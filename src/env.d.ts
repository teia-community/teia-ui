/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** base url for the report lists */
  readonly VITE_TEIA_REPORT: string
  /** url to the raw dist folder on teia-logo repository*/
  readonly VITE_LOGOS: string
  /** the graphql endpoint of the indexer (teztok instance) */
  readonly VITE_TEIA_GRAPHQL_API: string
  /** the base url of the tzkt API */
  readonly VITE_TZKT_API: string
  readonly VITE_TZPROFILES_GRAPHQL_API: string
  readonly VITE_IMGPROXY: string
  readonly VITE_IPFS_UPLOAD_PROXY: string
  /** public URL of the calendar .ics feed (Subscribe block); empty = derive from origin */
  readonly VITE_CALENDAR_ICS_URL: string
  /** read-only thetezos.com MEC API token (public by agreement with TTC) */
  readonly VITE_MEC_TOKEN: string
  readonly VITE_IPFS_DEFAULT_GATEWAY:
    | 'CDN'
    | 'CLOUDFLARE'
    | 'PINATA'
    | 'IPFS'
    | 'DWEB'
    | 'NFTSTORAGE'
  /** comma-separated RPC nodes, the first one is the default */
  readonly VITE_TEZOS_RPC_NODES: string
  /** WalletConnect (Reown) project ID; only used on VITE_WALLETCONNECT_ORIGINS */
  readonly VITE_WALLETCONNECT_PROJECT_ID: string
  /** comma-separated origins the project ID is registered for */
  readonly VITE_WALLETCONNECT_ORIGINS: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
