
import { useState } from 'react'

function App() {
  const [tickets, setTickets] = useState([
    { id: 1, table: 'Table 5', items: [
      { qty: 6, hindi: 'आलू पराठा', english: 'Aloo Paratha' },
      { qty: 12, hindi: 'तंदूरी रोटी', english: 'Tandoori Roti' },
    ]},
    { id: 2, table: 'Bus HR-55-XXXX', items: [
      { qty: 42, hindi: 'ढाबा थाली', english: 'Dhaba Thali' },
      { qty: 10, hindi: 'तंदूरी रोटी', english: 'Tandoori Roti' },
    ]},
    { id: 3, table: 'Table 12', items: [
      { qty: 2, hindi: 'दाल मखनी', english: 'Dal Makhani' },
    ]},
  ])

  function markReady(id) {
    setTickets(tickets.filter((ticket) => ticket.id !== id))
  }

  function getBreadCount() {
    const counts = {}
    tickets.forEach((ticket) => {
      ticket.items.forEach((item) => {
        if (item.english.includes('Roti') || item.english.includes('Paratha')) {
          const key = item.hindi + ' / ' + item.english
          counts[key] = (counts[key] || 0) + item.qty
        }
      })
    })
    return counts
  }

  const breadCounts = getBreadCount()

  const bigText = { fontSize: '28px' }
  const hugeText = { fontSize: '36px', fontWeight: 'bold' }

  return (
    <div style={{ fontFamily: 'Arial', padding: '10px' }}>
      <h1 style={hugeText}>Tandoor Station / तंदूर स्टेशन</h1>

      <div style={{ border: '3px solid orange', padding: '15px', marginBottom: '20px' }}>
        <h2 style={bigText}>Bread to make / बनाने के लिए</h2>
        {Object.keys(breadCounts).length === 0 && <p style={bigText}>No bread items pending</p>}
        {Object.entries(breadCounts).map(([name, count]) => (
          <p key={name} style={{ ...hugeText, margin: '15px 0' }}>{name} × {count}</p>
        ))}
      </div>

      {tickets.map((ticket) => (
        <div key={ticket.id} style={{ border: '2px solid black', margin: '10px 0', padding: '15px' }}>
          <h2 style={bigText}>{ticket.table}</h2>
          <ul>
            {ticket.items.map((item, index) => (
              <li key={index} style={bigText}>
                {item.qty} {item.hindi} / {item.english}
              </li>
            ))}
          </ul>
          <button onClick={() => markReady(ticket.id)} style={{ fontSize: '24px', padding: '10px 20px' }}>
            Ready
          </button>
        </div>
      ))}
    </div>
  )
}

export default App