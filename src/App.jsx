import { useState, useEffect, useRef } from 'react'
import { io } from 'socket.io-client'

const SERVER = 'http://localhost:4000'

function App() {
  const [tickets, setTickets] = useState([])
  const [connected, setConnected] = useState(false)
  const lastId = useRef(0) // ID of the last ticket received

  useEffect(() => {
    const socket = io(SERVER)

    // Add tickets, skip ones we already have, keep oldest first
    function addTickets(incoming) {
      incoming.forEach((t) => (lastId.current = Math.max(lastId.current, t.id)))
      setTickets((prev) => {
        const fresh = incoming.filter((t) => !prev.some((p) => p.id === t.id))
        return [...prev, ...fresh].sort((a, b) => a.id - b.id)
      })
    }

    // Runs on first connect and on every reconnect
    socket.on('connect', async () => {
      setConnected(true)
      const response = await fetch(`${SERVER}/tickets-after/${lastId.current}`)
      if (response.ok) addTickets(await response.json())
    })
    socket.on('disconnect', () => setConnected(false))
    socket.on('new-ticket', (ticket) => addTickets([ticket]))

    return () => socket.disconnect()
  }, [])

  function markReady(id) {
    setTickets((prev) => prev.filter((t) => t.id !== id))
  }

  const breadCounts = {}
  tickets.forEach((ticket) => {
    ticket.items.forEach((item) => {
      if (item.english.includes('Roti') || item.english.includes('Paratha')) {
        const name = item.hindi + ' / ' + item.english
        breadCounts[name] = (breadCounts[name] || 0) + item.qty
      }
    })
  })

  const big = { fontSize: '28px', margin: '12px 0' }

  return (
    <div style={{ fontFamily: 'Arial', padding: '10px' }}>
      <h1>तंदूर स्टेशन / Tandoor Station</h1>

      {!connected && (
        <div style={{ ...big, background: 'red', color: 'white', padding: '15px' }}>
          कनेक्शन टूट गया / Connection lost
        </div>
      )}

      <div style={{ border: '3px solid orange', padding: '10px' }}>
        <h2>बनाने के लिए / Bread to make</h2>
        {Object.entries(breadCounts).map(([name, count]) => (
          <p key={name} style={big}>{name} × {count}</p>
        ))}
      </div>

      {tickets.map((ticket) => (
        <div key={ticket.id} style={{ border: '2px solid gray', margin: '10px 0', padding: '10px' }}>
          <h2>{ticket.table}</h2>
          {ticket.items.map((item, i) => (
            <p key={i} style={big}>{item.qty} {item.hindi} / {item.english}</p>
          ))}
          <button onClick={() => markReady(ticket.id)} style={{ fontSize: '24px', padding: '10px 20px' }}>
            Ready
          </button>
        </div>
      ))}
    </div>
  )
}

export default App