import { useEffect } from 'react'
import { api } from '../utils/api'

export function useWebSocket(onMessage: (event: string, data: any) => void) {
  useEffect(() => {
    const handleEvent = (event: string, data: any) => onMessage(event, data)
    api.onEvent = handleEvent

    return () => {
      api.onEvent = null
    }
  }, [onMessage])

  return null
}