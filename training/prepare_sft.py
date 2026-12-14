import json
import random
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUTPUT = ROOT / "training" / "data"
SEED = 42
SYSTEM_PROMPT = (
    "You are an interview-practice assistant. Give a clear, concise answer "
    "to the interview question. Do not add unsupported details."
)


def read_jsonl(path):
    with path.open(encoding="utf-8") as file:
        return [json.loads(line) for line in file if line.strip()]


def make_example(question, answer):
    question = str(question).strip()
    answer = str(answer).strip()
    if not question or not answer:
        raise ValueError("Every training example must have a question and answer.")
    return {
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": question},
            {"role": "assistant", "content": f"Answer: {answer}"},
        ]
    }


def split_by_group(rows, group_key, validation_fraction, seed):
    groups = defaultdict(list)
    for row in rows:
        group = row.get(group_key)
        if not group:
            raise ValueError(f"Missing split group field: {group_key}")
        groups[group].append(row)

    group_names = sorted(groups)
    random.Random(seed).shuffle(group_names)
    validation_group_count = max(1, round(len(group_names) * validation_fraction))
    validation_groups = set(group_names[:validation_group_count])

    train_rows = []
    validation_rows = []
    for group_name, group_rows in groups.items():
        target = validation_rows if group_name in validation_groups else train_rows
        target.extend(group_rows)
    return train_rows, validation_rows


def split_by_topic(rows, validation_fraction, seed):
    groups = defaultdict(list)
    for row in rows:
        groups[row["topic"]].append(row)

    train_rows = []
    validation_rows = []
    for index, topic in enumerate(sorted(groups)):
        topic_rows = list(groups[topic])
        random.Random(seed + index).shuffle(topic_rows)
        validation_count = round(len(topic_rows) * validation_fraction)
        if len(topic_rows) >= 5:
            validation_count = max(1, validation_count)
        else:
            validation_count = 0
        validation_rows.extend(topic_rows[:validation_count])
        train_rows.extend(topic_rows[validation_count:])
    return train_rows, validation_rows


def write_jsonl(path, examples):
    with path.open("w", encoding="utf-8", newline="\n") as file:
        for example in examples:
            file.write(json.dumps(example, ensure_ascii=False) + "\n")


def main():
    unbluff = read_jsonl(
        RAW / "unbluffable-numeric-interview-questions" / "questions.jsonl"
    )
    quant = read_jsonl(
        RAW / "academicquant-quant-interview-questions" / "questions.jsonl"
    )

    unbluff_train, unbluff_validation = split_by_group(
        unbluff, "family_id", 0.2, SEED
    )
    quant_train, quant_validation = split_by_topic(quant, 0.2, SEED)

    train_examples = [
        make_example(row["question"], row["answer"])
        for row in unbluff_train + quant_train
    ]
    validation_examples = [
        make_example(row["question"], row["answer"])
        for row in unbluff_validation + quant_validation
    ]
    random.Random(SEED).shuffle(train_examples)
    random.Random(SEED + 1).shuffle(validation_examples)

    OUTPUT.mkdir(parents=True, exist_ok=True)
    write_jsonl(OUTPUT / "train.jsonl", train_examples)
    write_jsonl(OUTPUT / "validation.jsonl", validation_examples)
    print(
        f"Wrote {len(train_examples)} training and "
        f"{len(validation_examples)} validation examples to {OUTPUT}"
    )


if __name__ == "__main__":
    main()
