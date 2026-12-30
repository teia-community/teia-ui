import { useRef, useState } from 'react'
import { TagSuggestions } from '@components/tag-suggestions'
import { normalizeTag, parseTags, splitDraft } from '@utils/tag-suggestions.mjs'
import styles from '@style'

/**
 * Tags field: every tag is a chip that is removed by clicking it, so it is
 * clear what will be saved. Space, comma and Enter end a tag, like leaving
 * the field; a # starts the next one.
 *
 * @param {object} props
 * @param {string} props.value comma separated tags
 * @param {(value: string) => void} props.onChange
 * @param {string} [props.id]
 * @param {string} [props.label]
 * @param {string} [props.placeholder]
 * @param {string} [props.text] description or post body to suggest tags from
 * @param {string} [props.className]
 */
export function TagInput({
  value,
  onChange,
  id = 'tags',
  label,
  placeholder,
  text,
  className = '',
}) {
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')
  const inputRef = useRef(null)
  const tags = parseTags(value)

  const add = (typed) => {
    const taken = tags.map(normalizeTag)
    const entered = parseTags(typed)
    const added = entered.filter((tag) => !taken.includes(normalizeTag(tag)))
    const repeated = entered.filter((tag) => !added.includes(tag))
    if (added.length) onChange([...tags, ...added].join(','))
    if (entered.length) {
      setStatus(
        [
          added.length && `Added: ${added.join(', ')}`,
          repeated.length && `Already in your tags: ${repeated.join(', ')}`,
        ]
          .filter(Boolean)
          .join('. ')
      )
    }
  }

  const remove = (tag) => {
    onChange(tags.filter((item) => item !== tag).join(','))
    setStatus(`Removed: ${tag}`)
    inputRef.current?.focus()
  }

  const handleChange = (e) => {
    const [complete, rest] = splitDraft(e.target.value)
    add(complete)
    setDraft(rest)
  }

  const addDraft = () => {
    add(draft)
    setDraft('')
  }

  const handleKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') {
      // Would submit the form
      e.preventDefault()
      addDraft()
    } else if (e.key === 'Backspace' && !draft && !e.repeat && tags.length) {
      remove(tags[tags.length - 1])
    }
  }

  const handlePaste = (e) => {
    e.preventDefault()
    add(`${draft}${e.clipboardData.getData('text')}`)
    setDraft('')
  }

  return (
    <div className={`${styles.container} ${className}`}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
      )}
      <div className={styles.box}>
        {tags.length > 0 && (
          <ul className={styles.tags} aria-label="Your tags">
            {tags.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  className={styles.tag}
                  onClick={() => remove(tag)}
                  aria-label={`Remove the tag ${tag}`}
                  title="Click to remove"
                >
                  {tag}
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          id={id}
          ref={inputRef}
          type="text"
          name="tags"
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
          placeholder={tags.length ? 'Add another tag' : placeholder}
          value={draft}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onBlur={addDraft}
          aria-describedby={`${id}-help`}
        />
      </div>
      <p className={styles.help}>
        <span id={`${id}-help`}>
          Press space, comma or Enter after each tag. Click a tag to remove it.
        </span>{' '}
        <span role="status" className={styles.status}>
          {status}
        </span>
      </p>
      <TagSuggestions text={text} value={value} onAdd={add} />
    </div>
  )
}

export default TagInput
