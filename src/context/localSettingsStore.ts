import { createWithEqualityFn } from 'zustand/traditional'
import {
  persist,
  createJSONStorage,
  subscribeWithSelector,
} from 'zustand/middleware'
// import { useModalStore } from './modalStore'
import { FEED_LIST, DEFAULT_START_FEED, ACTIVITY_FEEDS } from '@constants'
import type { ActivityFeedKey } from '@constants'

type ViewMode = 'single' | 'masonry' | 'list'

// Order the 'v' shortcut cycles through.
const VIEW_MODES: ViewMode[] = ['single', 'masonry', 'list']

export type Theme = 'dark' | 'light' | 'kawaii' | 'aqua' | 'coffee' | 'midnight'

export const rpc_nodes: string[] = [
  ...import.meta.env.VITE_TEZOS_RPC_NODES.split(','),
  'custom',
]

type FeedType = (typeof FEED_LIST)[number]

export type RPC_NODES = (typeof rpc_nodes)[number]

interface LocalSettingsState {
  applyTheme: (theme: Theme) => void
  has_seen_banner: boolean
  /** The "back up your OBJKTs" notice on the own profile was closed. */
  backupNoticeDismissed: boolean
  /** The notice about old hicetnunc swaps on the own profile was closed. */
  v1SwapsNoticeDismissed: boolean
  /** The "Explore More" hint on the home page was closed, or the menu opened. */
  exploreHintDismissed: boolean
  /** Own works whose content warning from the moderators was noticed. */
  seenModeratorWarnings: string[]
  nsfwFriendly: boolean
  photosensitiveFriendly: boolean
  showBakerOnProfile: boolean
  showBakerOnToken: boolean
  startFeed: FeedType
  rpcNode: RPC_NODES
  /** Use this to query the current rpc url since it will also resolve the custom one.*/
  getRpcNode: () => RPC_NODES | string
  customRpcNode: string
  messageNotifications: boolean
  /** Activity feeds the viewer wants an unread dot for. Absent means off. */
  feedNotifications: Record<string, boolean>
  /** Currency treasury amounts are shown in beside tez. */
  fiatCurrency: string
  /** A rate set by hand, or null to follow the published one. */
  tezRateOverride: number | null
  setCustomRpcNode: (v: string) => void
  setMessageNotifications: (v: boolean) => void
  setFeedNotification: (feed: ActivityFeedKey, on: boolean) => void
  setAllFeedNotifications: (on: boolean) => void
  setFiatCurrency: (currency: string) => void
  setTezRateOverride: (rate: number | null) => void
  setNsfwFriendly: (v: boolean) => void
  setPhotosensitiveFriendly: (v: boolean) => void
  setShowBakerOnProfile: (v: boolean) => void
  setShowBakerOnToken: (v: boolean) => void
  setStartFeed: (v: FeedType | undefined) => void
  setRpcNode: (rpcNode?: RPC_NODES) => Promise<void>
  setTheme: (theme: Theme, apply?: boolean) => void
  setTilted: (tilted: boolean) => void
  setImgproxy: (imgproxy: boolean) => void
  setViewMode: (mode: ViewMode) => void
  setHasSeenBanner: (seen: boolean) => void
  setBackupNoticeDismissed: (dismissed: boolean) => void
  setV1SwapsNoticeDismissed: (dismissed: boolean) => void
  setExploreHintDismissed: (dismissed: boolean) => void
  setSeenModeratorWarnings: (token_ids: string[]) => void
  setZen: (zen: boolean) => void
  theme: Theme
  themeDark: Theme
  themeLight: Theme
  tilted: boolean
  imgproxy: boolean
  toggleTheme: () => void
  toggleViewMode: () => void
  toggleZen: () => void
  viewMode: ViewMode
  zen: boolean
}

const defaultValues = {
  viewMode: 'single' as ViewMode,
  nsfwFriendly: false,
  photosensitiveFriendly: false,
  showBakerOnProfile: true,
  showBakerOnToken: false,
  startFeed: DEFAULT_START_FEED,
  zen: false,
  theme: 'dark' as Theme,
  themeDark: 'dark' as Theme,
  themeLight: 'light' as Theme,
  rpcNode: rpc_nodes[0],
  customRpcNode: '',
  tilted: false,
  imgproxy: true,
  has_seen_banner: false,
  backupNoticeDismissed: false,
  v1SwapsNoticeDismissed: false,
  exploreHintDismissed: false,
  seenModeratorWarnings: [] as string[],
  messageNotifications: true,
  // Nothing is watched until the viewer asks for it.
  feedNotifications: {} as Record<string, boolean>,
  fiatCurrency: 'usd',
  tezRateOverride: null as number | null,
}
// TODO: replace all the "set" methods with one that merges the state with the provided partial object
export const useLocalSettings = createWithEqualityFn<LocalSettingsState>()(
  subscribeWithSelector(
    persist<LocalSettingsState>(
      (set, get) => ({
        ...defaultValues,
        setHasSeenBanner: (has_seen_banner) => set({ has_seen_banner }),
        setBackupNoticeDismissed: (backupNoticeDismissed) =>
          set({ backupNoticeDismissed }),
        setV1SwapsNoticeDismissed: (v1SwapsNoticeDismissed) =>
          set({ v1SwapsNoticeDismissed }),
        setExploreHintDismissed: (exploreHintDismissed) =>
          set({ exploreHintDismissed }),
        setSeenModeratorWarnings: (seenModeratorWarnings) =>
          set({ seenModeratorWarnings }),
        setMessageNotifications: (messageNotifications) =>
          set({ messageNotifications }),
        setFeedNotification: (feed, on) =>
          set((state) => ({
            feedNotifications: { ...state.feedNotifications, [feed]: on },
          })),
        setFiatCurrency: (fiatCurrency) => set({ fiatCurrency }),
        setTezRateOverride: (tezRateOverride) => set({ tezRateOverride }),
        setAllFeedNotifications: (on) =>
          set({
            feedNotifications: on
              ? Object.fromEntries(ACTIVITY_FEEDS.map((f) => [f.key, true]))
              : {},
          }),
        setTilted: (tilted) => set({ tilted }),
        setImgproxy: (imgproxy) => set({ imgproxy }),
        toggleViewMode: () =>
          set((state) => ({
            viewMode:
              VIEW_MODES[
                (VIEW_MODES.indexOf(state.viewMode) + 1) % VIEW_MODES.length
              ],
          })),
        toggleZen: () => set((state) => ({ zen: !state.zen })),
        setZen: (zen) => set({ zen }),
        toggleTheme: () =>
          set((state) => ({
            theme:
              state.theme === state.themeDark
                ? state.themeLight
                : state.themeDark,
          })),
        setViewMode: (viewMode: ViewMode) => set({ viewMode }),
        setTheme: (theme, apply) => {
          set({ theme })
          if (apply) {
            get().applyTheme(theme)
          }
        },
        applyTheme: (theme) => {
          const root = document.documentElement
          root.setAttribute('data-theme', theme)
        },
        getRpcNode: () => {
          const rpcNode = get().rpcNode
          if (rpcNode === 'custom') {
            const custom = get().customRpcNode
            return custom || rpcNode
          }
          return rpcNode
        },
        setCustomRpcNode: (customRpcNode: string) => {
          if (!customRpcNode || typeof customRpcNode !== 'string') {
            return
          }

          if (!customRpcNode.startsWith('http')) {
            customRpcNode = `https://${customRpcNode}`
          }
          set({ customRpcNode })
        },
        setRpcNode: async (rpcNode) => {
          // const show = useModalStore.getState().show
          set({ rpcNode })
          // show(
          //   'RPC Node Changed',
          //   'Please reload the page for it to take effect.'
          // )
          // await useUserStore.getState().sync({ rpcNode })
        },
        setNsfwFriendly: (nsfwFriendly) => set({ nsfwFriendly }),
        setPhotosensitiveFriendly: (photosensitiveFriendly) =>
          set({ photosensitiveFriendly }),
        setShowBakerOnProfile: (showBakerOnProfile) =>
          set({ showBakerOnProfile }),
        setShowBakerOnToken: (showBakerOnToken) => set({ showBakerOnToken }),
        setStartFeed: (startFeed) => set({ startFeed }),
      }),
      {
        name: 'settings',
        storage: createJSONStorage(() => localStorage), // or sessionStorage?
        version: 2,
        partialize: (state) =>
          Object.fromEntries(
            Object.entries(state).filter(([key]) =>
              Object.keys(defaultValues).includes(key),
            ),
          ) as LocalSettingsState,
        onRehydrateStorage: (state) => {
          return (state, error) => {
            if (error) {
              console.error('an error happened during hydration', error)
            }
            if (state) {
              // renamed when the Morocco feed was added to the list
              if ((state.startFeed as string) === 'Quake Aid') {
                state.startFeed = '🇹🇷🇸🇾 Quake Aid Turkey/Syria'
              }
              const isValid = rpc_nodes.includes(state.rpcNode)
              if (!isValid) {
                console.warn(
                  `Persisted RPC node "${state.rpcNode}" is no longer supported. Resetting to default.`,
                )
                state.rpcNode = rpc_nodes[0]
              }
            }
          }
        },
        migrate: (persistedState: any, version: number) => {
          console.debug('migrating settings from version', version)
          // here we can check against the version of the storage and makes updates accordingly.
          // useful to rename keys or restore value, we will first use it for the banner updates.
          persistedState.has_seen_banner = false

          return persistedState
        },
      },
    ),
  ),
)
