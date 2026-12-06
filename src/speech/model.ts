export type DictationField = "title" | "description";

/** A partial transcript replaces the previous hypothesis, never appends it. */
export function withDictation(original: string, transcript: string): string {
  const text = transcript.trim();
  if (!text) return original;
  return `${original}${original && !/\s$/.test(original) ? " " : ""}${text}`;
}

export class DictationDraft {
  private current: {
    id: string;
    field: DictationField;
    original: string;
  } | null = null;

  begin(id: string, field: DictationField, original: string): void {
    this.current = { id, field, original };
  }

  accept(
    id: string,
    transcript: string,
  ): { field: DictationField; text: string } | null {
    if (!this.current || this.current.id !== id) return null;
    return {
      field: this.current.field,
      text: withDictation(this.current.original, transcript),
    };
  }

  clear(): void {
    this.current = null;
  }
}
