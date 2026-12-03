export interface StatusStore {
  /** Number of episodes per status, for example { draft: 1, published: 12 }. */
  countByStatus(): Promise<Record<string, number>>;
}

export const STATUS_STORE = Symbol('STATUS_STORE');
