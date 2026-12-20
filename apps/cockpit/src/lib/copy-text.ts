/** Copy plain text to the clipboard (web only; rejects when the browser denies clipboard access). */
export async function copyTextToClipboard(value: string): Promise<void> {
  await navigator.clipboard.writeText(value);
}
