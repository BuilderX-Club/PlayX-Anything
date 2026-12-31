declare module "playx-test:nap" {
  export function createGame(env: {
    input: object;
    look: string;
    cue: () => void;
  }): {
    action(type: string, key: string): void;
    status(): string;
    reset(): void;
    tick(dt: number): void;
  };
}
