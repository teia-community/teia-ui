import { useState, useEffect, useRef, useMemo, Suspense } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useUserStore } from '@context/userStore'
import { useModalStore } from '@context/modalStore'
import { useLocalSettings } from '@context/localSettingsStore'
import { Button } from '@atoms/button'
import { TextDisclaimer } from '@atoms/text-disclaimer'
import { Checkbox, Input } from '@atoms/input'
import {
  LICENSE_TYPES_OPTIONS,
  MIN_ROYALTIES,
  MAX_ROYALTIES,
  MAX_EDITIONS,
  TEIA_MULTISIG_BLOG_TAG,
} from '@constants'
import { useMultisigAddresses } from '@data/swr'
import { useModerators } from '@data/roles'
import { prepareFile } from '@data/ipfs'
import {
  convertFileToFileForm,
  generateTypedArtCoverImage,
  generateCoverAndThumbnail,
  getImageDimensions,
  removeExtension,
  extensionFromMimetype,
} from '@utils/mint'
import { tokenSearchCommand } from '../../components/text/TokenSearchCommand'
import { TagSuggestions } from '@components/tag-suggestions'
import { appendTag } from '@utils/tag-suggestions.mjs'
import { recordRecentTags } from '@utils/recent-tags'
import MDEditor from '@components/md-editor'
import styles from './index.module.scss'

/** Parse teia-token HTML comments from markdown content */
function parseEmbeddedTokens(content) {
  const regex = /<!-- teia-token:(\{.*?\}) -->/g
  const tokens = []
  let match
  while ((match = regex.exec(content)) !== null) {
    try {
      tokens.push(JSON.parse(match[1]))
    } catch {
      // skip malformed comments
    }
  }
  return tokens
}

// Markdown Audio Preview - Might be moved to a shared function later

const AUDIO_EXTENSIONS = /\.(mp3|wav|ogg|flac|aac|m4a|opus|webm)(\?|$)/i

const previewComponents = {
  img: ({ alt, src, ...props }) => {
    if (alt === 'Audio' || AUDIO_EXTENSIONS.test(src)) {
      return (
        <audio
          controls
          src={src}
          style={{ width: '100%', display: 'block', minHeight: '54px' }}
        />
      )
    }
    return <img alt={alt} src={src} {...props} />
  },
}

const DRAFT_KEY = 'teia-text-draft'

export default function NewPost() {
  const navigate = useNavigate()
  const address = useUserStore((st) => st.address)
  const proxyAddress = useUserStore((st) => st.proxyAddress)
  const mint = useUserStore((st) => st.mint)
  const theme = useLocalSettings((st) => st.theme)

  // Restore draft from localStorage as initial state (parsed once)
  const [initialDraft] = useState(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      return raw ? JSON.parse(raw) : {}
    } catch (e) {
      return {}
    }
  })

  const [title, setTitle] = useState(initialDraft.title || '')
  const [content, setContent] = useState(initialDraft.content || '')
  const [tags, setTags] = useState(initialDraft.tags || '')
  const [editions, setEditions] = useState(1)
  const [royalties, setRoyalties] = useState(MIN_ROYALTIES)
  const [license, setLicense] = useState(LICENSE_TYPES_OPTIONS[0])
  const [isOfficialPost, setIsOfficialPost] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const draftSavedRef = useRef(null)

  const minterAddress = proxyAddress || address
  const multisigAddresses = useMultisigAddresses()
  const { data: moderators } = useModerators()
  const canPostOfficial =
    multisigAddresses.includes(minterAddress) ||
    Boolean(moderators?.includes(minterAddress))

  // Parse embedded tokens from markdown content
  const embeddedTokens = useMemo(() => parseEmbeddedTokens(content), [content])

  // Save draft on changes (debounced) — uses ref to avoid re-renders
  useEffect(() => {
    let hideTimer
    const timer = setTimeout(() => {
      if (title || content || tags) {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ title, content, tags })
        )
        if (draftSavedRef.current) {
          draftSavedRef.current.style.display = 'block'
          hideTimer = setTimeout(() => {
            if (draftSavedRef.current)
              draftSavedRef.current.style.display = 'none'
          }, 2000)
        }
      }
    }, 1000)
    return () => {
      clearTimeout(timer)
      clearTimeout(hideTimer)
    }
  }, [title, content, tags])

  // Redirect to text if not connected
  if (!address) {
    return <Navigate to="/text" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!content.trim()) {
      useModalStore
        .getState()
        .show('Error', 'Please write some content for your post.')
      return
    }

    if (editions < 1 || editions > MAX_EDITIONS) {
      useModalStore
        .getState()
        .show('Error', `Editions must be between 1 and ${MAX_EDITIONS}`)
      return
    }

    if (royalties < MIN_ROYALTIES || royalties > MAX_ROYALTIES) {
      useModalStore
        .getState()
        .show(
          'Error',
          `Royalties must be between ${MIN_ROYALTIES}% and ${MAX_ROYALTIES}%`
        )
      return
    }

    setIsSubmitting(true)

    try {
      const step = useModalStore.getState().step
      const show = useModalStore.getState().show

      step('Preparing Text Post', 'Creating markdown file...')

      // Create markdown file
      const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
      const file = new File([blob], 'blog-post.md', {
        type: 'text/markdown',
        lastModified: Date.now(),
      })

      // Convert to FileForm format
      const artifact = await convertFileToFileForm(file)
      artifact.reader = URL.createObjectURL(blob)

      step('Preparing Text Post', 'Generating cover image...')

      // We may process this via mintStore in the future

      // Generate cover image from content
      const coverFile = await generateTypedArtCoverImage(content, false)
      const cover = await convertFileToFileForm(coverFile)

      // Generate thumbnail
      const { thumbnail } = await generateCoverAndThumbnail(cover)

      // Set cover format
      const cleanName = `${removeExtension(
        artifact.file.name
      )}.${extensionFromMimetype(cover.mimeType)}`
      const coverDims = await getImageDimensions(cover)
      cover.format = {
        mimeType: cover.mimeType,
        fileSize: cover.buffer.byteLength,
        fileName: cleanName,
        dimensions: {
          value: `${coverDims.imageWidth}x${coverDims.imageHeight}`,
          unit: 'px',
        },
      }

      // Set thumbnail format
      if (thumbnail) {
        const thumbDims = await getImageDimensions(thumbnail)
        thumbnail.format = {
          mimeType: thumbnail.mimeType,
          fileSize: thumbnail.buffer.byteLength,
          fileName: cleanName,
          dimensions: {
            value: `${thumbDims.imageWidth}x${thumbDims.imageHeight}`,
            unit: 'px',
          },
        }
      }

      step('Preparing Text Post', 'Uploading to IPFS...')

      const tagList = tags
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t)
      if (!tagList.includes('text')) {
        tagList.push('text')
      }
      if (isOfficialPost && !tagList.includes(TEIA_MULTISIG_BLOG_TAG)) {
        tagList.push(TEIA_MULTISIG_BLOG_TAG)
      }
      const finalTags = tagList.join(',')

      //const description = content.slice(0, 55).replace(/\n+/g, ' ').trim()
      const description = ''

      // Build embedded tokens metadata (if any tokens were embedded)
      const teiaEmbeddedTokens =
        embeddedTokens.length > 0
          ? embeddedTokens.map((t) => ({
              token_id: t.token_id,
              artist_address: t.artist_address,
            }))
          : undefined

      // Upload to IPFS
      const cid = await prepareFile({
        name: title,
        description,
        tags: finalTags,
        address: minterAddress,
        file: artifact,
        cover,
        thumbnail,
        rights: license?.value || '',
        rightsUri: undefined,
        language: undefined,
        accessibility: '',
        contentRating: '',
        formats: [
          {
            mimeType: 'text/markdown',
            fileSize: file.size,
            fileName: file.name,
          },
        ],
        teiaEmbeddedTokens,
      })

      if (!cid) {
        throw new Error('Failed to upload to IPFS')
      }

      step('Minting Text Post', 'Please confirm the transaction...')

      // Mint
      await mint(minterAddress, editions, cid, royalties)

      show(
        'Success!',
        'Text post has been minted successfully. It may take a few minutes for the indexer to update before your post appears.'
      )

      // Clear draft from localStorage
      localStorage.removeItem(DRAFT_KEY)

      // Remember what the user typed (not the automatic "text" tag) so their
      // own words come back in future suggestions.
      recordRecentTags(tags)

      // Reset form and navigate to created posts
      setTitle('')
      setContent('')
      setTags('')
      setEditions(1)
      setRoyalties(MIN_ROYALTIES)

      // Navigate to posts. delay added
      setTimeout(() => {
        useModalStore.getState().close()
        navigate('/text/yourposts')
      }, 2000)
    } catch (error) {
      console.error('Mint error:', error)
      useModalStore
        .getState()
        .show(
          'Mint Failed',
          error.message || 'An error occurred while minting your post.'
        )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className={styles.newpost_form}>
      {canPostOfficial && (
        <div className={styles.field}>
          <Checkbox
            label="Bulletin Teia Text Post (Multisig Members & Moderators Only)"
            checked={isOfficialPost}
            onCheck={setIsOfficialPost}
          />
        </div>
      )}

      <div className={styles.field} data-tour="text-title">
        <label htmlFor="title">Title</label>
        <Input
          id="title"
          type="text"
          placeholder="Give your post a title (optional)"
          value={title}
          onChange={(_, e) => setTitle(e.target.value)}
          maxLength={500}
        />
      </div>

      <div className={styles.field} data-tour="text-content">
        <label htmlFor="content">Content</label>
        <div
          className={styles.editor_wrapper}
          data-color-mode={theme === 'dark' ? 'dark' : 'light'}
        >
          <Suspense
            fallback={
              <div className={styles.editor_loading}>Loading editor...</div>
            }
          >
            <MDEditor
              id="content"
              value={content}
              onChange={setContent}
              preview="live"
              height={400}
              textareaProps={{
                placeholder: 'Write your text post in Markdown...',
              }}
              previewOptions={{ components: previewComponents }}
              extraCommands={[tokenSearchCommand]}
            />
          </Suspense>
        </div>
        <small
          ref={draftSavedRef}
          className={styles.draft_saved}
          style={{ display: 'none' }}
        >
          Draft saved
        </small>
        {embeddedTokens.length > 0 && (
          <small className={styles.hint}>
            {embeddedTokens.length} embedded token
            {embeddedTokens.length !== 1 ? 's' : ''}
            {' \u2014 '}
            {[
              ...new Set(
                embeddedTokens.map((t) => t.artist_name || t.artist_address)
              ),
            ].join(', ')}
          </small>
        )}
      </div>

      <div className={styles.field} data-tour="text-tags">
        <label htmlFor="tags">Tags</label>
        <Input
          id="tags"
          type="text"
          placeholder="Comma separated, e.g.: art, thoughts, tutorial"
          value={tags}
          onChange={(_, e) => setTags(e.target.value)}
        />
        <TagSuggestions
          text={content}
          value={tags}
          onAdd={(tag) => setTags((current) => appendTag(current, tag))}
        />
        <small className={styles.hint}>
          The "text" tag will be added automatically
        </small>
      </div>

      <div className={styles.field_row} data-tour="text-editions">
        <div className={styles.field}>
          <label htmlFor="editions">Editions</label>
          <Input
            id="editions"
            type="number"
            min={1}
            max={MAX_EDITIONS}
            value={editions}
            onChange={(_, e) => setEditions(parseInt(e.target.value) || 1)}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="royalties">Royalties (%)</label>
          <Input
            id="royalties"
            type="number"
            min={MIN_ROYALTIES}
            max={MAX_ROYALTIES}
            value={royalties}
            onChange={(_, e) =>
              setRoyalties(parseInt(e.target.value) || MIN_ROYALTIES)
            }
          />
        </div>
      </div>

      <div className={styles.field} data-tour="text-license">
        <label htmlFor="license">License</label>
        <select
          id="license"
          className={styles.select}
          value={license?.value || ''}
          onChange={(e) => {
            const selected = LICENSE_TYPES_OPTIONS.find(
              (opt) => opt.value === e.target.value
            )
            setLicense(selected)
          }}
        >
          {LICENSE_TYPES_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <TextDisclaimer />

      <div className={styles.actions}>
        <Button
          type="submit"
          disabled={isSubmitting || !content.trim()}
          shadow_box
          data-tour="text-mint"
        >
          {isSubmitting ? 'Minting...' : 'Mint Post'}
        </Button>
      </div>
    </form>
  )
}
