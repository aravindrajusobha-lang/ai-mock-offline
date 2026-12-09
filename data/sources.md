# Interview dataset sources

The raw files below were downloaded without modifying their contents. Record counts are data rows (CSV header excluded) or non-empty JSONL records. Hugging Face repositories are pinned to the revision used for the download.

## Included datasets

| Dataset | Source URL | License | License URL | Author | Records |
|---|---|---|---|---|---:|
| Unbluffable Numeric Interview Questions | https://huggingface.co/datasets/unbluff/unbluffable-numeric-interview-questions (revision `a9603a15e10333407273b5ca24329e7a9f9add33`) | MIT | https://opensource.org/license/mit | chisom-OOO (Unbluff) | 600 |
| Quant Interview Questions with Numeric Answers | https://huggingface.co/datasets/academicquant/quant-interview-questions (revision `27775acc6e0b8dc0bf5997a4b1cd45ae49cdc1f4`) | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | academicquant | 241 |

### Attribution text

- **Unbluffable Numeric Interview Questions:** “Unbluffable Numeric Interview Questions” by chisom-OOO, © 2026, licensed under the MIT License. Source: https://huggingface.co/datasets/unbluff/unbluffable-numeric-interview-questions. The original LICENSE file is retained alongside the raw data.
- **Quant Interview Questions with Numeric Answers:** “Quant interview questions with numeric answers” by academicquant, licensed under CC BY 4.0. Source: https://huggingface.co/datasets/academicquant/quant-interview-questions. License: https://creativecommons.org/licenses/by/4.0/. The downloaded data is unmodified.

The raw files and source README/license files are stored under `data/raw/<dataset-name>/`.

## Candidates not included

- **Rudra Kumar Gupta / PrepMaster Placement & Interview Quiz Questions** — https://huggingface.co/datasets/haoxianc/rudrakumargupta_prepmaster-placement-and-interview-quiz-questions. Although the mirror contains an MIT LICENSE, its README also says the dataset is released for “educational and research use.” These terms conflict, so commercial-use permission could not be verified and the data was not downloaded.
- **Shlok307 Interview Questions** — https://huggingface.co/datasets/Shlok307/Interview_questions. Its card claims CC BY 4.0, but also says it is modified from a Kaggle dataset whose license was unspecified. Because the upstream rights could not be verified, it was not downloaded.
- **academicquant HFT and quant developer interview questions** — https://huggingface.co/datasets/academicquant/hft-interview-questions. CC BY 4.0 is declared, but the dataset contains questions only; answers are not in the dataset file, so it does not meet the question-and-answer requirement.
- **Nembi AI job interview dataset** — https://huggingface.co/datasets/Nembi/llm-job-interview-dataset. Apache-2.0 is declared, but the described records produce interview questions from a resume and job description rather than question-and-answer pairs.
- **ML & DS Coding Interview Question Bank** — https://huggingface.co/datasets/haoxianc/shamimhasan8_ml-and-ds-coding-interview-question-bank. MIT is declared and its LICENSE was verified, but the downloaded CSV has no answer column (its fields are `id`, `question`, `difficulty`, `category`, and `date`), despite the README describing answer summaries. It was not retained as a Q&A dataset.
- **ChigozieAnyaejiP Interview_questions** — https://huggingface.co/datasets/ChigozieAnyaejiP/Interview_questions. The repository metadata has an MIT label, but the checked dataset card did not provide license text or attribution/provenance information sufficient to verify the terms for the dataset contents; it was not downloaded.
- Other search results with no license declaration, an `other` license, or a gated download were excluded because their permitted commercial and derivative use could not be verified.
