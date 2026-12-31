import { RootErrorBoundary } from '@atoms/error/RootErrorBoundary'
import { Tags } from '@pages/tags/index'
import { About } from '@pages/about'
import { Donate } from '@pages/donate'
import {
  CollabContractsOverview,
  CollabDisplay,
  Collaborate,
  CreateCollaboration,
  CollabsToSign,
} from '@pages/collaborate'
import Text from '@pages/text'
import Calendar from '@pages/calendar'
import Projects from '@pages/projects'
import ProjectDetail from '@pages/projects/detail'
import CalendarEvent from '@pages/calendar/event'
import Community from '@pages/text/Community'
import MemberPosts from '@pages/text/MemberPosts'
import OfficialPosts from '@pages/text/OfficialPosts'
import YourPosts from '@pages/text/YourPosts'
import NewPost from '@pages/text/NewPost'
import { Settings } from '@pages/config/Settings'
import { Subjkt } from '@pages/config/Subjkt'
import { DAO, Claim, ProposalDisplay } from '@pages/dao'
import {
  DaoParameters,
  DaoProposals,
  SubmitDaoProposals,
  DaoFees,
  DaoMultisigProposals,
} from '@pages/dao/tabs'
import {
  WikiLayout,
  WikiHome,
  WikiPage,
  WikiCreate,
  WikiEdit,
  WikiHistory,
  WikiProposals,
  WikiAdmin,
} from '@pages/wiki'
import {
  CurationsHome,
  CurationDetail,
  CurationEditor,
  CurationPlayer,
  CurationsMigrate,
} from '@pages/curations'
import { TeiaPolls, PollDisplay } from '@pages/polls'
import { Polls, CreatePolls, Discourse } from '@pages/polls/tabs'
import { FAQ } from '@pages/faq'
import { Home } from '@pages/home'
import FriendsFeed from '@pages/home/feeds/friends-feed'
import {
  IranFeed,
  PakistanFeed,
  UkraineFeed,
  AudioFeed,
  GifFeed,
  GlbFeed,
  HtmlSvgFeed,
  ImageFeed,
  VideoFeed,
  NewObjktsFeed,
  OneOfOneFeed,
  RandomFeed,
  RecentSalesFeed,
  TagFeed,
  PdfFeed,
  MarkdownFeed,
  TextFeed,
  QuakeFeed,
  MoroccoQuakeFeed,
  Tez4PalFeed,
  Art4ArtistsFeed,
} from '@pages/home/feeds'
import Mint from '@pages/mint'
import { ObjktDisplay } from '@pages/objkt-display'
import {
  Info,
  Burn,
  Collectors,
  Comments,
  History,
  Swap,
  Transfer,
  Copyright,
  Baker,
} from '@pages/objkt-display/tabs'
import Display from '@pages/profile'
import BakerPage from '@pages/baker'
import BakersPage from '@pages/bakers'
import Collections from '@pages/profile/collections'
import Creations from '@pages/profile/creations'
import Collabs from '@pages/profile/collabs'
import TextPosts from '@pages/profile/text-posts'
import Activity from '@pages/profile/activity'
import ProfileChannels from '@pages/profile/channels'
import ProfileComments from '@pages/profile/comments'
import ProfileCurations from '@pages/profile/curations'

// Messaging
import NotificationsCenter from '@pages/notifications'
import ChannelList from '@components/channels/ChannelList'
import ChannelView from '@components/channels/ChannelView'
import CreateChannel from '@components/channels/CreateChannel'
import ChannelSettings from '@components/channels/ChannelSettings'
import DmRedirect from '@components/channels/DmRedirect'
import { ModerationConsole, RequireModerator } from '@pages/admin'
import { StatsPage } from '@pages/stats'

import Sync from '@pages/sync'
import { Terms } from '@pages/terms'
import ReactDOM from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import isPropValid from '@emotion/is-prop-valid'
import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  Route,
  RouterProvider,
} from 'react-router'
import App from './App'
import * as serviceWorker from './serviceWorker'
import './styles/index.scss'
import { IconCache } from '@utils/with-icon'
import { Preview } from '@components/preview/index'
import MintForm from '@components/form/MintForm'
import { ListsFeed } from '@pages/home/feeds/lists-feed'
import { MidiFeed } from '@pages/home/feeds/mime-type-feed'
import TeiaActivity from '@pages/activity'
import { TradesFeed, SocialFeed } from '@pages/home/feeds/teia-activity-feed'
import TextActivityFeed from '@pages/home/feeds/text-activity-feed'
import {
  CalendarActivityFeed,
  CopyrightActivityFeed,
  CurationsActivityFeed,
  WikiActivityFeed,
} from '@pages/home/feeds/chain-activity-feed'
import PollsActivityFeed from '@pages/home/feeds/poll-activity-feed'
import {
  DonationsActivityFeed,
  FountainActivityFeed,
} from '@pages/home/feeds/donation-activity-feed'
import CopyrightForm from '@components/copyright/wizard/form/CopyrightForm'
import CopyrightPage from '@pages/copyright'
import { CopyrightPreview } from '@components/copyright/wizard/preview'
import { CopyrightCreate } from '@components/copyright/wizard/create'
import CopyrightDisplay from '@components/copyright/profile/CopyrightDisplay'
import { CodeOfConduct } from '@pages/codeofconduct'
import { CoreValues } from '@pages/corevalues'
import { PrivacyPolicy } from '@pages/privacypolicy'
import AdminCopyrightPage from '@pages/admincopyright'
import CopyrightMarketplace from '@pages/copyrightmarketplace'
import V1Swaps from '@pages/v1-swaps'

const display_routes = (
  <>
    <Route index element={<Creations />} />
    <Route exact path="collection" element={<Collections />} />
    <Route exact path="collabs" element={<Collabs />} />
    <Route exact path="text" element={<TextPosts />} />
    <Route exact path="activity" element={<Activity />} />
    <Route exact path="channels" element={<ProfileChannels />} />
    <Route exact path="comments" element={<ProfileComments />} />
    <Route exact path="copyrights" element={<CopyrightDisplay />} />
    <Route exact path="curations" element={<ProfileCurations />} />
    <Route path="*" />
  </>
)

//TODO(mel): Check/Update site map / robot.txt
const router = createBrowserRouter(
  createRoutesFromElements(
    <Route>
      {/* Player opens in its own popup window. */}
      <Route path="curations/:id/play" element={<CurationPlayer />} />
      <Route path="*" errorElement={<RootErrorBoundary />} element={<App />}>
        <Route path="/*" index element={<Home />} />
        <Route path="admincopyright" element={<AdminCopyrightPage />} />
        <Route path="feed" element={<Home />}>
          <Route path="sales" element={<RecentSalesFeed />} />
          <Route path="lists" element={<ListsFeed />} />

          <Route
            path="tezospride"
            element={<TagFeed tag="tezospride" namespace="tezospride" />}
          />

          <Route path="iran" element={<IranFeed />} />
          <Route path="tez4pal" element={<Tez4PalFeed />} />
          <Route path="art4artists" element={<Art4ArtistsFeed />} />
          <Route path="morocco-quake-aid" element={<MoroccoQuakeFeed />} />
          <Route path="quake-aid" element={<QuakeFeed />} />
          <Route path="iran" element={<IranFeed />} />
          <Route path="pakistan" element={<PakistanFeed />} />
          <Route path="ukraine" element={<UkraineFeed />} />
          <Route path="random" element={<RandomFeed />} />
          <Route path="newobjkts" element={<NewObjktsFeed />} />
          <Route path="1-1" element={<OneOfOneFeed />} />
          <Route path="glb" element={<GlbFeed />} />
          <Route path="video" element={<VideoFeed />} />
          <Route path="image" element={<ImageFeed />} />
          <Route path="audio" element={<AudioFeed />} />
          <Route path="html-svg" element={<HtmlSvgFeed />} />
          <Route path="pdf" element={<PdfFeed />} />
          <Route path="md" element={<MarkdownFeed />} />
          <Route path="txt" element={<TextFeed />} />
          <Route path="midi" element={<MidiFeed />} />

          <Route path="gif" element={<GifFeed />} />
          <Route path="friends/:address" element={<FriendsFeed />} />
          <Route path="*" />
        </Route>
        <Route path="search/*" element={<Home isSearch />} />

        <Route path="kt/:address" element={<Display />}>
          <Route index element={<CollabDisplay />} />
          <Route
            path="collection"
            element={
              <CollabDisplay>
                <Collections />
              </CollabDisplay>
            }
          />
        </Route>
        <Route path="collab/:name" element={<Display />}>
          <Route index element={<CollabDisplay />} />
          <Route
            path="collection"
            element={
              <CollabDisplay>
                <Collections />
              </CollabDisplay>
            }
          />
        </Route>
        <Route exact path="about" element={<About />} />
        <Route path="donate/*" element={<Donate />} />
        <Route exact path="terms" element={<Terms />} />
        <Route exact path="faq" element={<FAQ />} />
        <Route exact path="codeofconduct" element={<CodeOfConduct />} />
        <Route exact path="corevalues" element={<CoreValues />} />
        <Route exact path="privacypolicy" element={<PrivacyPolicy />} />
        <Route path="sync" element={<Sync />} />
        <Route exact path="mint" element={<Mint />}>
          <Route index element={<MintForm />} />
          <Route path="preview" element={<Preview />} />
          <Route path="*" />
        </Route>
        <Route exact path="copyright" element={<CopyrightPage />}>
          <Route index element={<CopyrightForm />} />
          <Route path="preview" element={<CopyrightPreview />} />
          <Route path="create" element={<CopyrightCreate />} />
          <Route path="*" />
        </Route>
        <Route path="copyrightmarketplace" element={<CopyrightMarketplace />} />
        <Route path="collaborate" element={<Collaborate />}>
          <Route index element={<CollabContractsOverview />} />
          <Route path="sign" element={<CollabsToSign />} />
          <Route path="create" element={<CreateCollaboration />} />
          <Route
            path="collections"
            element={<CreateCollaboration isCollection />}
          />
          <Route path="*" />
        </Route>
        <Route path="calendar" element={<Calendar />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/:slug" element={<ProjectDetail />} />
        <Route path="calendar/event/:id" element={<CalendarEvent />} />
        <Route path="text" element={<Text />}>
          <Route index element={<Community />} />
          <Route path="members" element={<MemberPosts />} />
          <Route path="bulletin" element={<OfficialPosts />} />
          <Route path="yourposts" element={<YourPosts />} />
          <Route path="newpost" element={<NewPost />} />
          <Route path="*" />
        </Route>
        <Route path="objkt/:id" element={<ObjktDisplay />}>
          <Route index element={<Info />} />
          <Route path="listings" element={<Collectors />} />
          <Route path="history" element={<History />} />
          <Route path="comments" element={<Comments />} />
          <Route path="swap" element={<Swap />} />
          <Route path="burn" element={<Burn />} />
          <Route path="transfer" element={<Transfer />} />
          <Route path="copyright" element={<Copyright />} />
          <Route path="baker" element={<Baker />} />
          <Route path="*" />
        </Route>
        <Route path="v1-swaps" element={<V1Swaps />} />
        <Route path="bakers" element={<BakersPage />} />
        <Route path="baker/:address" element={<BakerPage />} />
        <Route path="subjkt/*" element={<Subjkt />} />
        <Route path="settings/*" element={<Settings />} />
        <Route path="claim/*" element={<Claim />} />
        <Route path="dao" element={<DAO />}>
          <Route index element={<DaoParameters />} />
          <Route path="proposals" element={<DaoProposals />} />
          <Route path="proposals/:view" element={<DaoProposals />} />
          <Route path="submit" element={<SubmitDaoProposals />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="stats/:view" element={<StatsPage />} />
          <Route path="fees" element={<DaoFees />} />
          <Route path="multisig" element={<DaoMultisigProposals />} />
          <Route path="multisig/:view" element={<DaoMultisigProposals />} />
          <Route path="*" element={<DaoParameters />} />
        </Route>
        <Route path="proposal/:id" element={<ProposalDisplay />} />
        <Route path="polls" element={<TeiaPolls />}>
          <Route index element={<Polls />} />
          <Route path="create" element={<CreatePolls />} />
          <Route path="discourse" element={<Discourse />} />
          <Route path="*" element={<Polls />} />
        </Route>
        <Route path="poll/:id" element={<PollDisplay />} />
        <Route path="wiki" element={<WikiLayout />}>
          <Route index element={<WikiHome />} />
          <Route path="create" element={<WikiCreate />} />
          <Route path="admin" element={<WikiAdmin />} />
          <Route path="proposals" element={<WikiProposals />} />
          <Route path=":id" element={<WikiPage />} />
          <Route path=":id/edit" element={<WikiEdit />} />
          <Route path=":id/history" element={<WikiHistory />} />
          <Route path="*" />
        </Route>
        <Route path="curations" element={<CurationsHome />} />
        <Route path="curations/create" element={<CurationEditor />} />
        <Route path="curations/migrate" element={<CurationsMigrate />} />
        <Route path="curations/:id" element={<CurationDetail />} />
        <Route path="curations/:id/edit" element={<CurationEditor />} />
        <Route path="publicchannels" element={<ChannelList />} />
        <Route path="notifications" element={<NotificationsCenter />} />
        <Route path="inbox/channels" element={<ChannelList />} />
        <Route path="inbox/channels/create" element={<CreateChannel />} />
        <Route path="inbox/channels/:id" element={<ChannelView />} />
        <Route
          path="inbox/channels/:id/settings"
          element={<ChannelSettings />}
        />
        <Route path="inbox/dm/:address" element={<DmRedirect />} />
        <Route
          path="moderation"
          element={
            <RequireModerator>
              <ModerationConsole />
            </RequireModerator>
          }
        />
        <Route path="activity" element={<TeiaActivity />}>
          <Route index element={<Navigate to="social" replace />} />
          <Route path="trades" element={<TradesFeed />} />
          <Route path="social" element={<SocialFeed />} />
          <Route path="text" element={<TextActivityFeed />} />
          <Route path="curations" element={<CurationsActivityFeed />} />
          <Route path="calendar" element={<CalendarActivityFeed />} />
          <Route path="copyright" element={<CopyrightActivityFeed />} />
          <Route path="wiki" element={<WikiActivityFeed />} />
          <Route path="polls" element={<PollsActivityFeed />} />
          <Route path="donations" element={<DonationsActivityFeed />} />
          <Route path="fountain" element={<FountainActivityFeed />} />
        </Route>
        <Route path="tags/:tag" element={<Tags />} />
        <Route path="tz/:address" element={<Display />}>
          {display_routes}
        </Route>

        <Route path=":name" element={<Display />}>
          {display_routes}
        </Route>
      </Route>
    </Route>
  ),
  // PR previews are served from a subfolder
  { basename: import.meta.env.BASE_URL }
)

ReactDOM.createRoot(document.getElementById('root')).render(
  // <React.StrictMode>

  <IconCache.Provider value={{}}>
    {/* framer-motion 9 picked this up on its own to keep non-DOM props
        (e.g. Button's router props on motion.button) off DOM elements;
        current versions only use it when it is passed in. */}
    <MotionConfig isValidProp={isPropValid}>
      <RouterProvider router={router} />
    </MotionConfig>
  </IconCache.Provider>

  // </React.StrictMode>,
)

// If you want your app to work offline and load faster, you can change
// unregister() to register() below. Note this comes with some pitfalls.
// Learn more about service workers: https://bit.ly/CRA-PWA
serviceWorker.unregister()
