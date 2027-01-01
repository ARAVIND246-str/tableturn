import KitchenScreen from './KitchenScreen'
import { useEffect, useState } from 'react'
import './App.css'

type MenuItem = {
  id: number
  code: string
  name: string
  nameHindi: string | null
  category: string
  station: string
  timeSlots: string[]
  choices: string[]
}

type MenuPrice = {
  id: number
  outlet: string
  seatingArea: string
  portion: string
  price: string
}

function MenuManagement() {
  const [items, setItems] = useState<MenuItem[]>([])
  const [selected, setSelected] = useState<MenuItem | null>(null)
  const [prices, setPrices] = useState<MenuPrice[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/v1/menu')
      .then(res => {
        if (!res.ok) throw new Error('Unable to load menu')
        return res.json()
      })
      .then(result => setItems(result.data))
      .catch(() => setError('Unable to connect to the backend'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!selected) return

    const controller = new AbortController()

    fetch('/api/v1/menu/' + selected.id + '/prices', {
      signal: controller.signal
    })
      .then(res => {
        if (!res.ok) throw new Error('Unable to load prices')
        return res.json()
      })
      .then(result => setPrices(result.data))
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError('Unable to load prices')
        }
      })

    return () => controller.abort()
  }, [selected])

    const filteredItems = items.filter(item =>
      (item.name + ' ' + item.code + ' ' + item.category)
        .toLowerCase()
        .includes(search.toLowerCase())
    )

  return (
    <main className="menu-app">
      <header>
        <h1>TableTurn</h1>
        <p>Menu Management | Development Demo</p>
      </header>

      <h2>Menu Items ({items.length})</h2>

      <input
        className="search"
        placeholder="Search menu items..."
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      {loading && <p>Loading menu...</p>}
      {error && <p role="alert">{error}</p>}

      <div className="menu-layout">
        <section className="menu-list">
          {filteredItems.map(item => (
            <button
              key={item.id}
              className={
                selected?.id === item.id
                  ? 'menu-item active'
                  : 'menu-item'
              }
              onClick={() => {
                setPrices([])
                setError('')
                setSelected(item)
              }}
            >
              <strong>{item.name}</strong>
              <span>{item.code} | {item.category}</span>
            </button>
          ))}
        </section>

        <section className="menu-details">
          {selected ? (
            <>
              <h2>{selected.name}</h2>
              <p>{selected.nameHindi}</p>

              <p><strong>Code:</strong> {selected.code}</p>
              <p><strong>Category:</strong> {selected.category}</p>
              <p><strong>Kitchen station:</strong> {selected.station}</p>
              <p>
                <strong>Time slots:</strong>{' '}
                {selected.timeSlots.join(', ') || 'Not specified'}
              </p>
              <p>
                <strong>Choices:</strong>{' '}
                {selected.choices.join(', ') || 'None configured'}
              </p>

              <h3>Configured Outlet Prices</h3>

              <table>
                <thead>
                  <tr>
                    <th>Outlet</th>
                    <th>Seating</th>
                    <th>Portion</th>
                    <th>Base price</th>
                  </tr>
                </thead>
                <tbody>
                  {prices.map(price => (
                    <tr key={price.id}>
                      <td>{price.outlet}</td>
                      <td>{price.seatingArea}</td>
                      <td>{price.portion}</td>
                      <td>₹{Number(price.price).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p>
                Final selling prices may include applicable
                surcharges.
              </p>
            </>
          ) : (
            <p>Select a menu item to view its details.</p>
          )}
        </section>
      </div>
    </main>
  )
}

function App() {
  if (window.location.pathname === '/kitchen') {
    return <KitchenScreen />
  }

  return <MenuManagement />
}

export default App