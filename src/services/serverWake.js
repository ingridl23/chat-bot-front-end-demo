import { useSyncExternalStore } from 'react'

// El backend de la demo corre en el plan gratis de Render: se duerme tras 15 minutos sin uso
// y el primer pedido lo despierta, lo que puede tardar varios minutos. Si un pedido no
// recibe respuesta en SLOW_AFTER_MS se muestra un aviso (ServerWakeBanner) hasta que
// terminen todos los pedidos lentos.
const SLOW_AFTER_MS = 5000

let slowCount = 0
const listeners = new Set()

const emit = () => listeners.forEach((listener) => listener())

// Registra un pedido en curso. Devuelve la función que hay que llamar cuando termina
// (bien o mal); llamarla más de una vez no tiene efecto.
export function trackRequest() {
  let slow = false
  let finished = false
  const timer = setTimeout(() => {
    slow = true
    slowCount += 1
    emit()
  }, SLOW_AFTER_MS)

  return () => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    if (slow) {
      slowCount -= 1
      emit()
    }
  }
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// true mientras haya algún pedido que tarda más de lo normal.
export const useServerWaking = () => useSyncExternalStore(subscribe, () => slowCount > 0)
