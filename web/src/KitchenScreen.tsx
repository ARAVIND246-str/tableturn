import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import './KitchenScreen.css'

const stations = ['tandoor', 'main', 'halwai', 'chai']

type TicketItem = {
  name: string
  nameHindi?: string
  quantity: number
  station: string
}

type Ticket = {
  id: string
  orderId: string
  table: string
  station: string
  items: TicketItem[]
  createdAt: string
  receivedMs?: number
}

export default function KitchenScreen() {
  const requestedStation = (
    new URLSearchParams(window.location.search)
      .get('station') || 'tandoor'
  ).toLowerCase()

  const station = stations.includes(requestedStation)
    ? requestedStation
    : 'tandoor'

  const [tickets, setTickets] = useState<Ticket[]>([])
  const [connected, setConnected] = useState(false)
  const [message, setMessage] = useState('Connecting...')

  useEffect(() => {
    const socket = io('http://127.0.0.1:10000', {
      autoConnect: false
    })

    socket.on('connect', () => {
      socket.emit('join-station', station)
    })

    socket.on('station-joined', () => {
      setConnected(true)
      setMessage('Live connection')
    })

    socket.on('disconnect', () => {
      setConnected(false)
      setMessage('Disconnected - reconnecting')
    })

    socket.on('connect_error', () => {
      setConnected(false)
      setMessage('Unable to connect to kitchen server')
    })

    socket.on('station-error', (error: string) => {
      setConnected(false)
      setMessage(error)
    })

    socket.on('new-ticket', (ticket: Ticket) => {
      if (ticket.station !== station) return

      const receivedMs = Math.max(
        0,
        Date.now() - Date.parse(ticket.createdAt)
      )

      setTickets(previous => {
        if (previous.some(item => item.id === ticket.id)) {
          return previous
        }

        return [...previous, { ...ticket, receivedMs }]
      })
    })

    socket.connect()

    return () => {
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [station])

  return (
    <main className="kds">
      <header className="kds-header">
        <div>
          <h1>TableTurn Kitchen</h1>
          <p>Station: {station.toUpperCase()}</p>
        </div>

        <span className={
          connected ? 'kds-online' : 'kds-offline'
        }>
          {message}
        </span>
      </header>

      <nav className="kds-nav">
        {stations.map(name => (
          <a
            key={name}
            href={'/kitchen?station=' + name}
            className={name === station ? 'selected' : ''}
          >
            {name.toUpperCase()}
          </a>
        ))}
      </nav>

      <h2>Incoming orders ({tickets.length})</h2>

      {!connected && (
        <p role="alert">
          Kitchen connection unavailable.
          Tickets may be missed while disconnected.
        </p>
      )}

      {tickets.length === 0 && (
        <div className="kds-empty">
          <h2>Waiting for orders</h2>
          <p>New kitchen tickets will appear here automatically.</p>
        </div>
      )}

      <section className="kds-grid">
        {tickets.map(ticket => (
          <article className="kds-ticket" key={ticket.id}>
            <div className="kds-ticket-header">
              <strong>{ticket.table}</strong>

              <span>
                {new Date(ticket.createdAt).toLocaleTimeString()}
              </span>
            </div>

            <p>Order #{ticket.orderId.slice(0, 8)}</p>

            {ticket.items.map((item, index) => (
              <div className="kds-item" key={index}>
                <div>
                  <strong>{item.nameHindi || item.name}</strong>

                  {item.nameHindi && <p>{item.name}</p>}
                </div>

                <strong>× {item.quantity}</strong>
              </div>
            ))}

            <footer>
              Received in {ticket.receivedMs} ms
            </footer>
          </article>
        ))}
      </section>
    </main>
  )
}