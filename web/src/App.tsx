import { useEffect, useState, type FormEvent } from 'react'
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

type StaffInfo = {
  id: string
  name: string
  email: string
  role: string
  companyId: number
  outletId: string | null
}

const TOKEN_STORAGE_KEY = 'tableturn_token'
const STAFF_STORAGE_KEY = 'tableturn_staff'

function App() {
  const [token, setToken] = useState<string>(() =>
    sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? ''
  )
  const [staff, setStaff] = useState<StaffInfo | null>(() => {
    const raw = sessionStorage.getItem(STAFF_STORAGE_KEY)
    if (!raw) return null
    try {
      return JSON.parse(raw) as StaffInfo
    } catch {
      return null
    }
  })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  const [items, setItems] = useState<MenuItem[]>([])
  const [selected, setSelected] = useState<MenuItem | null>(null)
  const [prices, setPrices] = useState<MenuPrice[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(() =>
    Boolean(sessionStorage.getItem(TOKEN_STORAGE_KEY))
  )

  function clearSession(message = '') {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    sessionStorage.removeItem(STAFF_STORAGE_KEY)
    setToken('')
    setStaff(null)
    setItems([])
    setSelected(null)
    setPrices([])
    setError('')
    setLoading(false)
    setAuthError(message)
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)

    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      })
      const result = await res.json()

      if (!res.ok) {
        setAuthError(result.message || 'Login failed')
        return
      }

      const nextToken = result.data.token as string
      const nextStaff = result.data.staff as StaffInfo
      sessionStorage.setItem(TOKEN_STORAGE_KEY, nextToken)
      sessionStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(nextStaff))
      setError('')
      setLoading(true)
      setToken(nextToken)
      setStaff(nextStaff)
      setPassword('')
    } catch {
      setAuthError('Unable to connect to the backend')
    } finally {
      setAuthLoading(false)
    }
  }

  useEffect(() => {
    if (!token) return

    const controller = new AbortController()

    fetch('/api/v1/menu', {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    })
      .then(res => {
        if (res.status === 401) {
          clearSession('Session expired. Please sign in again.')
          return null
        }
        if (!res.ok) throw new Error('Unable to load menu')
        return res.json()
      })
      .then(result => {
        if (result) setItems(result.data)
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError('Unable to connect to the backend')
        }
      })
      .finally(() => setLoading(false))

    return () => controller.abort()
  }, [token])

  useEffect(() => {
    if (!selected || !token) return

    const controller = new AbortController()

    fetch('/api/v1/menu/' + selected.id + '/prices', {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    })
      .then(res => {
        if (res.status === 401) {
          clearSession('Session expired. Please sign in again.')
          return null
        }
        if (!res.ok) throw new Error('Unable to load prices')
        return res.json()
      })
      .then(result => {
        if (result) setPrices(result.data)
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError('Unable to load prices')
        }
      })

    return () => controller.abort()
  }, [selected, token])

  if (!token) {
    return (
      <main className="menu-app">
        <header>
          <h1>TableTurn</h1>
          <p>Menu Management | Staff Sign In</p>
        </header>

        <section className="menu-details auth-card">
          <h2>Sign in</h2>
          <form onSubmit={handleLogin} className="auth-form">
            <label>
              Email
              <input
                className="search"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="username"
              />
            </label>
            <label>
              Password
              <input
                className="search"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </label>
            {authError && <p role="alert" className="auth-error">{authError}</p>}
            <button type="submit" className="auth-button" disabled={authLoading}>
              {authLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </section>
      </main>
    )
  }

  const filteredItems = items.filter(item =>
    (item.name + ' ' + item.code + ' ' + item.category)
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  return (
    <main className="menu-app">
      <header className="menu-header">
        <div>
          <h1>TableTurn</h1>
          <p>
            Menu Management{staff ? ` | ${staff.name} (${staff.role})` : ''}
          </p>
        </div>
        <button type="button" className="auth-button" onClick={() => clearSession()}>
          Sign Out
        </button>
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

export default App