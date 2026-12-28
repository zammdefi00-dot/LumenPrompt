/** The message a wallet signs to prove it may see a prompt (SEP-53). */
export const revealMessage = (id: number, address: string, at: string) =>
  `LumenPrompt: show prompt #${id} to ${address} at ${at}`
