export type ClassValue = string | number | boolean | null | undefined | ClassValue[]

export function cn(...inputs: ClassValue[]): string {
  const out: string[] = []
  const walk = (arr: ClassValue[]) => {
    for (const item of arr) {
      if (Array.isArray(item)) walk(item)
      else if (typeof item === 'string' || typeof item === 'number') {
        const s = String(item).trim()
        if (s) out.push(s)
      }
    }
  }
  walk(inputs)
  return out.join(' ')
}
