import { useOfficialTextPosts } from '@data/text'
import { Container } from '@atoms/layout'
import { Loading } from '@atoms/loading'
import { TextPostCard } from '../../components/text/TextPostCard'
import { RoleLegend } from '@components/user-badges'
import styles from '@style'

export default function OfficialPosts() {
  const { data, error, isLoading } = useOfficialTextPosts(100)

  if (error) {
    return (
      <Container>
        <p>Error loading official posts: {error.message}</p>
      </Container>
    )
  }

  if (isLoading || !data) {
    return <Loading message="Loading official posts" />
  }

  const posts = data.tokens || []

  if (posts.length === 0) {
    return (
      <div className={styles.empty}>
        <p>No official text posts yet.</p>
      </div>
    )
  }

  return (
    <>
      <p className={styles.description}>
        Official updates from TEIA's core members and moderators on community
        events and developments.
        <RoleLegend className={styles.legend} />
      </p>
      <div className={styles.posts_list}>
        {posts.map((nft, i) => (
          <TextPostCard
            key={nft.token_id}
            nft={nft}
            showRole
            tourTarget={i === 0 ? 'text-post' : undefined}
          />
        ))}
      </div>
    </>
  )
}
