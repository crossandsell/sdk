declare module 'next/server' {
  export class NextRequest { nextUrl: URL }
  export const NextResponse: { json(body: unknown, init?: { status?: number; headers?: Record<string, string> }): Response };
}
declare module 'express' {
  export interface Request { query: Record<string, unknown> }
  export interface Response { set(k: string, v: string): Response; status(n: number): Response; json(b: unknown): Response }
  export function Router(): { get(path: string, handler: (req: Request, res: Response) => void | Promise<void>): void };
}
declare module 'react' {
  export function useState<T>(v: T): [T, (v: T) => void];
  export function useEffect(f: () => void | (() => void), deps?: unknown[]): void;
  export function useRef<T>(v: T | null): { current: T | null };
}
declare namespace JSX { interface IntrinsicElements { [name: string]: any } interface IntrinsicAttributes { key?: string | number } }
