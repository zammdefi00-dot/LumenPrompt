'use client'
// Two ways in: a demo wallet kept in this browser (no install, funded on testnet), or a real
// Stellar wallet through Stellar Wallets Kit (Freighter, xBull, Lobstr, Albedo…).
import { Keypair, TransactionBuilder, hash } from '@stellar/stellar-sdk'
import { Buffer } from 'buffer'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { balances, NET, type Signer } from './chain'

export type Wallet = Signer & {
  kind: 'demo' | 'kit'
  signMessage: (message: string) => Promise<string>
}

type Ctx = {
  wallet: Wallet | null
  balance: number | null
  /** USDC held, or null when the wallet has no USDC trustline yet. */
  usdc: number | null
  eurc: number | null
  busy: boolean
  error: string | null
  startDemo: () => Promise<void>
  connectKit: () => Promise<void>
  disconnect: () => void
  refreshBalance: () => Promise<void>
}

const WalletCtx = createContext<Ctx | null>(null)
const DEMO_KEY = 'lp.demo'
const KIT_KEY = 'lp.kit'
const OFF_KEY = 'lp.off'

async function friendbot(address: string) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${address}`)
  if (!r.ok && r.status !== 400) throw new Error('Friendbot could not fund the wallet. Try again.')
}

async function fetchBalance(address: string): Promise<number | null> {
  return (await balances(address))?.xlm ?? null
}

function demoWallet(secret: string): Wallet {
  const kp = Keypair.fromSecret(secret)
  return {
    kind: 'demo',
    address: kp.publicKey(),
    signTx: async (x) => {
      const tx = TransactionBuilder.fromXDR(x, NET.passphrase)
      tx.sign(kp)
      return tx.toXDR()
    },
    signMessage: async (m) =>
      Buffer.from(kp.sign(hash(Buffer.concat([Buffer.from('Stellar Signed Message:\n'), Buffer.from(m)])))).toString('base64'),
  }
}

async function kit() {
  const { StellarWalletsKit } = await import('@creit.tech/stellar-wallets-kit/sdk')
  const { defaultModules } = await import('@creit.tech/stellar-wallets-kit/modules/utils')
  const { Networks } = await import('@creit.tech/stellar-wallets-kit/types')
  if (!(globalThis as { __lpKit?: boolean }).__lpKit) {
    StellarWalletsKit.init({ modules: defaultModules(), network: Networks.TESTNET })
    ;(globalThis as { __lpKit?: boolean }).__lpKit = true
  }
  return StellarWalletsKit
}

function kitWallet(address: string): Wallet {
  return {
    kind: 'kit',
    address,
    signTx: async (x) => (await (await kit()).signTransaction(x, { networkPassphrase: NET.passphrase, address })).signedTxXdr,
    signMessage: async (m) =>
      (await (await kit()).signMessage(m, { networkPassphrase: NET.passphrase, address })).signedMessage,
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [balance, setBalance] = useState<number | null>(null)
  const [usdc, setUsdc] = useState<number | null>(null)
  const [eurc, setEurc] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const demo = localStorage.getItem(DEMO_KEY)
    const k = localStorage.getItem(KIT_KEY)
    // Restore the last wallet. Deferred so the first render matches the server's.
    Promise.resolve().then(() => {
      if (k) {
        const { id, address } = JSON.parse(k) as { id: string; address: string }
        kit().then((K) => K.setWallet(id)).catch(() => {})
        setWallet(kitWallet(address))
      } else if (demo && !localStorage.getItem(OFF_KEY)) setWallet(demoWallet(demo))
    })
  }, [])

  const refreshBalance = useCallback(async () => {
    if (!wallet) return
    const b = await balances(wallet.address).catch(() => null)
    setBalance(b?.xlm ?? null)
    setUsdc(b?.usdc ?? null)
    setEurc(b?.eurc ?? null)
  }, [wallet])
  useEffect(() => {
    if (!wallet) return
    let alive = true
    balances(wallet.address)
      .then((b) => {
        if (!alive) return
        setBalance(b?.xlm ?? null)
        setUsdc(b?.usdc ?? null)
    setEurc(b?.eurc ?? null)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [wallet])

  const startDemo = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      let secret = localStorage.getItem(DEMO_KEY)
      if (!secret) {
        const kp = Keypair.random()
        await friendbot(kp.publicKey())
        secret = kp.secret()
        localStorage.setItem(DEMO_KEY, secret)
      }
      localStorage.removeItem(KIT_KEY)
      localStorage.removeItem(OFF_KEY)
      setWallet(demoWallet(secret))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }, [])

  const connectKit = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const K = await kit()
      const { address } = await K.authModal()
      localStorage.setItem(KIT_KEY, JSON.stringify({ id: K.selectedModule.productId, address }))
      if ((await fetchBalance(address)) === 0) await friendbot(address)
      setWallet(kitWallet(address))
    } catch (e) {
      const msg = e instanceof Error ? e.message : (e as { message?: string })?.message
      if (msg && !/closed|cancel/i.test(msg)) setError(msg)
    } finally {
      setBusy(false)
    }
  }, [])

  const disconnect = useCallback(() => {
    localStorage.removeItem(KIT_KEY)
    localStorage.setItem(OFF_KEY, '1')
    setWallet(null)
    setBalance(null)
    setUsdc(null)
    setEurc(null)
  }, [])

  const value = useMemo(
    () => ({ wallet, balance, usdc, eurc, busy, error, startDemo, connectKit, disconnect, refreshBalance }),
    [wallet, balance, usdc, eurc, busy, error, startDemo, connectKit, disconnect, refreshBalance],
  )
  return <WalletCtx.Provider value={value}>{children}</WalletCtx.Provider>
}

export function useWallet() {
  const c = useContext(WalletCtx)
  if (!c) throw new Error('useWallet must be used inside WalletProvider')
  return c
}
