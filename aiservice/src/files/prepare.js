import { parseNotes } from '../notes/parser.js';
import { generateQuestions } from '../questions/generator.js';

const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 100_000;
const FILE_TYPES = {
  '.pdf': { mediaType: 'application/pdf', kind: 'document' },
  '.docx': {
    mediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    kind: 'document',
  },
  '.txt': { mediaType: 'text/plain', kind: 'document' },
  '.md': { mediaType: 'text/markdown', kind: 'document' },
  '.png': { mediaType: 'image/png', kind: 'image' },
  '.jpg': { mediaType: 'image/jpeg', kind: 'image' },
  '.jpeg': { mediaType: 'image/jpeg', kind: 'image' },
  '.webp': { mediaType: 'image/webp', kind: 'image' },
  '.gif': { mediaType: 'image/gif', kind: 'image' },
};

export class FilePreparationError extends Error {
  constructor(message, { status = 502, code = 'FILE_PREPARATION_ERROR' } = {}) {
    super(message);
    this.name = 'FilePreparationError';
    this.status = status;
    this.code = code;
  }
}

function getExtension(filename) {
  const basename = String(filename ?? '').split(/[\\/]/).at(-1) ?? '';
  const match = basename.match(/\.[^.]+$/);
  return match?.[0]?.toLowerCase() ?? '';
}

function getOutputText(result) {
  const parts = (result.output ?? [])
    .flatMap(item => item.content ?? [])
    .filter(item => item.type === 'output_text' && typeof item.text === 'string')
    .map(item => item.text.trim())
    .filter(Boolean);
  return parts.join('\n\n');
}

export async function prepareUploadedFile({
  file,
  apiKey = process.env.OPENAI_API_KEY,
  fetchImpl = fetch,
  timeoutMs = 60_000,
} = {}) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new TypeError('Choose a file to prepare interview questions from.');
  }
  const extension = getExtension(file.originalname);
  const format = FILE_TYPES[extension];
  if (!format) {
    throw new TypeError('Supported files are PDF, DOCX, TXT, Markdown, PNG, JPG, JPEG, and WEBP.');
  }
  if (!file.buffer.length) throw new TypeError('The selected file is empty.');
  if (file.buffer.length > MAX_FILE_BYTES) {
    throw new RangeError('Files must be 20 MB or smaller.');
  }
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    throw new FilePreparationError('OpenAI file preparation is not configured on the server.', {
      status: 503,
      code: 'OPENAI_NOT_CONFIGURED',
    });
  }

  const filename = String(file.originalname).split(/[\\/]/).at(-1) || `upload${extension}`;
  const dataUrl = `data:${format.mediaType};base64,${file.buffer.toString('base64')}`;
  const attachment = format.kind === 'image'
    ? { type: 'input_image', image_url: dataUrl, detail: 'high' }
    : { type: 'input_file', filename, file_data: dataUrl };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let extractedText;
  try {
    const response = await fetchImpl(OPENAI_RESPONSES_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4.1-mini',
        input: [{
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: 'Extract the study or interview-relevant text from this file. Preserve headings, definitions, examples, and key facts. For an image, transcribe all readable text. Return only the extracted text; do not summarize or invent missing content.',
            },
            attachment,
          ],
        }],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new FilePreparationError(`OpenAI file analysis failed with HTTP ${response.status}.`);
    }
    extractedText = getOutputText(await response.json());
  } catch (error) {
    if (error instanceof FilePreparationError) throw error;
    if (error?.name === 'AbortError') {
      throw new FilePreparationError('File analysis timed out. Try a smaller file.', {
        status: 504,
        code: 'FILE_PREPARATION_TIMEOUT',
      });
    }
    throw new FilePreparationError('Unable to reach the OpenAI file analysis service.');
  } finally {
    clearTimeout(timer);
  }

  if (!extractedText) {
    throw new FilePreparationError('No readable study text was found in this file.', {
      status: 422,
      code: 'NO_READABLE_TEXT',
    });
  }
  if (extractedText.length > MAX_EXTRACTED_CHARACTERS) {
    throw new RangeError(`Extracted text exceeds the ${MAX_EXTRACTED_CHARACTERS} character limit.`);
  }

  const parsed = parseNotes(extractedText, {
    format: extension === '.pdf' ? 'pdf' : extension === '.md' ? 'md' : 'txt',
  });
  const generated = generateQuestions({ chunks: parsed.chunks, count: 15 });
  if (!generated.questions.length) {
    throw new FilePreparationError('The file did not contain enough readable content to prepare questions.', {
      status: 422,
      code: 'NO_QUESTIONS_PREPARED',
    });
  }
  const title = filename.replace(/\.[^.]+$/, '').trim().slice(0, 100) || 'Uploaded notes';

  return {
    title,
    text: extractedText,
    topics: parsed.topics,
    questionCount: generated.questions.length,
    explanation: generated.explanation,
  };
}
