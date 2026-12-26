/** What the relay asks for: its addresses, and a password that lasts until `until`, in epoch milliseconds. */
export type RelayPass = { urls: string[]; username: string; credential: string; until: number };
