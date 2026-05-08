import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'aicapstone:theme'

function readInitial(): Theme {
  if (typeof window === 'undefined') return 'dark'
  const saved = window.localStorage.getItem(STORAGE_KEY)
  return saved === 'light' ? 'light' : 'dark'
}

/**
 * 테마(dark/light) 상태를 관리하는 훅.
 *
 * - localStorage에 영속 저장 (탭 새로고침에도 유지)
 * - <body>에 `theme-light` 클래스를 토글해 글로벌 CSS 오버라이드를 적용
 * - 기본값: dark (기존 화면 유지)
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readInitial)

  useEffect(() => {
    const body = document.body
    if (theme === 'light') {
      body.classList.add('theme-light')
    } else {
      body.classList.remove('theme-light')
    }
    window.localStorage.setItem(STORAGE_KEY, theme)
  }, [theme])

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  return { theme, setTheme, toggleTheme }
}
