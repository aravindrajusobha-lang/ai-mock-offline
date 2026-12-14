# Qwen3 fine-tuning data preparation

The raw dataset files are kept unchanged in `../data/raw/`. The licensed source
and attribution details are recorded in `../data/sources.md`.

Run the standard-library preparation script from the repository root:

```powershell
training\.venv\Scripts\python.exe training\prepare_sft.py
```

It creates `training/data/train.jsonl` and `training/data/validation.jsonl` in
chat-message format. Unbluffable variants are split by `family_id` so related
generated questions do not cross the train/validation boundary. AcademicQuant
examples are split within topic with a fixed seed. The resulting data is
dominated by numeric quant and reasoning questions; it is not a broad software
engineering interview corpus. Review the examples before using them to train.

## Run Unsloth QLoRA on Google Colab

The local PC does not have a CUDA GPU. To run training in Colab:

1. In Colab, select **Runtime > Change runtime type > T4 GPU** (or another
   compatible CUDA GPU).
2. Upload `training/data/train.jsonl`, `training/data/validation.jsonl`,
   `training/train_qwen3_lora.py`, and `training/requirements-colab.txt` from
   the repository.
3. Install Unsloth and Datasets, then confirm the GPU:

   ```python
   %pip install -r requirements-colab.txt
   import torch
   assert torch.cuda.is_available(), "Select a GPU runtime before training."
   print(torch.cuda.get_device_name(0))
   ```

4. Start QLoRA fine-tuning and GGUF export:

   ```python
   !python train_qwen3_lora.py --train-file train.jsonl --validation-file validation.jsonl --model-id Qwen/Qwen3-4B --output-dir interviewer-lora --gguf-dir interviewer_gguf
   ```

The script follows the supplied Unsloth recipe: Qwen3 4B, 4-bit loading,
LoRA, 2048-token sequences, and two epochs. It also evaluates on the held-out
validation split, computes loss on assistant responses, and exports a
`q4_k_m` GGUF. It stops before loading model weights if CUDA is unavailable.
The base model download is several gigabytes;
allow time and storage in the runtime. Training saves both a LoRA adapter and
an Ollama-compatible GGUF. After export, zip and download both outputs:

   ```python
   !zip -qr interviewer-outputs.zip interviewer-lora interviewer_gguf
   from google.colab import files
   files.download("interviewer-outputs.zip")
   ```

The training corpus is small and mostly numeric interview QA. Compare its
validation loss and manually test representative interview questions before
using the export. For Ollama, point a `Modelfile`'s `FROM` line to the actual
`.gguf` file path printed at the end of training, then run `ollama create`.
Keep dataset attribution in `../data/sources.md` with any redistributed data
or model artifacts.
