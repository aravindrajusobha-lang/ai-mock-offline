import argparse
import json
from pathlib import Path


def parse_args():
    parser = argparse.ArgumentParser(
        description="Fine-tune Qwen3 with Unsloth and export a GGUF."
    )
    parser.add_argument("--train-file", type=Path, default=Path("train.jsonl"))
    parser.add_argument(
        "--validation-file", type=Path, default=Path("validation.jsonl")
    )
    parser.add_argument(
        "--output-dir", type=Path, default=Path("interviewer-lora")
    )
    parser.add_argument("--gguf-dir", type=Path, default=Path("interviewer_gguf"))
    parser.add_argument("--model-id", default="Qwen/Qwen3-4B")
    parser.add_argument("--epochs", type=float, default=2)
    parser.add_argument("--max-seq-length", type=int, default=2048)
    parser.add_argument("--quantization-method", default="q4_k_m")
    return parser.parse_args()


def validate_jsonl(path):
    if not path.is_file():
        raise FileNotFoundError(f"Dataset file not found: {path}")
    count = 0
    with path.open(encoding="utf-8") as file:
        for line_number, line in enumerate(file, start=1):
            if not line.strip():
                continue
            row = json.loads(line)
            messages = row.get("messages")
            if not isinstance(messages, list):
                raise ValueError(f"{path}:{line_number}: expected a messages list")
            roles = [message.get("role") for message in messages]
            if roles != ["system", "user", "assistant"]:
                raise ValueError(f"{path}:{line_number}: invalid chat roles")
            if any(not message.get("content", "").strip() for message in messages):
                raise ValueError(f"{path}:{line_number}: empty message content")
            count += 1
    if count == 0:
        raise ValueError(f"Dataset file is empty: {path}")
    return count


def main():
    args = parse_args()
    train_count = validate_jsonl(args.train_file)
    validation_count = validate_jsonl(args.validation_file)

    import torch
    from datasets import load_dataset
    from trl import SFTConfig, SFTTrainer
    from unsloth import FastLanguageModel

    if not torch.cuda.is_available():
        raise RuntimeError(
            "CUDA GPU not detected. In Colab, select Runtime > Change runtime type > T4 GPU."
        )

    gpu_name = torch.cuda.get_device_name(0)
    gpu_memory_gib = torch.cuda.get_device_properties(0).total_memory / (1024**3)
    print(
        f"GPU: {gpu_name} ({gpu_memory_gib:.1f} GiB); "
        f"training examples: {train_count}; validation examples: {validation_count}"
    )

    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name=args.model_id,
        max_seq_length=args.max_seq_length,
        load_in_4bit=True,
    )
    model = FastLanguageModel.get_peft_model(
        model,
        r=16,
        lora_alpha=16,
        target_modules=[
            "q_proj",
            "k_proj",
            "v_proj",
            "o_proj",
            "gate_proj",
            "up_proj",
            "down_proj",
        ],
        use_gradient_checkpointing="unsloth",
        random_state=3407,
        max_seq_length=args.max_seq_length,
    )

    data = load_dataset(
        "json",
        data_files={
            "train": str(args.train_file),
            "validation": str(args.validation_file),
        },
    )

    training_args = SFTConfig(
        output_dir=str(args.output_dir.resolve()),
        num_train_epochs=args.epochs,
        per_device_train_batch_size=2,
        per_device_eval_batch_size=2,
        gradient_accumulation_steps=4,
        learning_rate=2e-4,
        warmup_steps=10,
        logging_steps=10,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        fp16=True,
        optim="adamw_8bit",
        max_length=args.max_seq_length,
        assistant_only_loss=True,
        seed=3407,
        report_to="none",
    )
    trainer = SFTTrainer(
        model=model,
        args=training_args,
        train_dataset=data["train"],
        eval_dataset=data["validation"],
        processing_class=tokenizer,
    )

    trainer.train()
    metrics = trainer.evaluate()
    trainer.save_model(str(args.output_dir))
    tokenizer.save_pretrained(str(args.output_dir))
    print(f"Final evaluation: {metrics}")
    print(f"LoRA adapter saved to {args.output_dir.resolve()}")

    model.save_pretrained_gguf(
        str(args.gguf_dir),
        tokenizer,
        quantization_method=args.quantization_method,
    )
    gguf_files = sorted(args.gguf_dir.rglob("*.gguf"))
    if not gguf_files:
        raise FileNotFoundError(
            f"No GGUF files found under {args.gguf_dir.resolve()}"
        )
    print("GGUF export:")
    for gguf_file in gguf_files:
        print(f"  {gguf_file.resolve()}")


if __name__ == "__main__":
    main()
