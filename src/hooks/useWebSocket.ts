import { useEffect } from 'react'

export function useWebSocket(onMessage: (event: string, data: any) => void) {
  useEffect(() => {
    // implementado integração com WebSocket quando disponível
    onMessage; 
    return () => {
      // cleanup
    }
  }, [onMessage])

  return null
}