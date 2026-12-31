import classnames from 'classnames'
import styles from '@style'
import './index.css'
import { useUserStore } from '@context/userStore'
import { useFit } from './useFit'

/**
 * @param {import("@types").MediaTypeProps} renderOptions - Th options for the media renderer
 */
export const VectorComponent = ({
  artifactUri,
  previewUri,
  displayView,
  nft,
}) => {
  const address = useUserStore((st) => st.address)
  const { box, size, style } = useFit(previewUri || artifactUri)
  const tall = displayView && size && size.width < size.height
  const classes = classnames({
    [styles.container]: true,
    [styles.interactive]: displayView,
    [styles.display]: displayView,
    [styles.sized]: displayView && size,
    [styles.tall]: tall,
  })

  let _viewer_ = false
  let _objkt_ = false

  if (address) {
    _viewer_ = address
  }

  if (nft.token_id) {
    _objkt_ = nft.token_id
  }

  const path = previewUri
    ? previewUri
    : `${artifactUri}?creator=${nft.artist_address}&viewer=${_viewer_}&objkt=${_objkt_}`

  return displayView ? (
    <div
      ref={box}
      className={classes}
      data-tall={tall || undefined}
      style={
        size && {
          '--ratio': size.width / size.height,
          '--width': `${size.width}px`,
        }
      }
    >
      <iframe
        style={style}
        title={`SVG object ${nft.token_id}`}
        src={path}
        sandbox="allow-scripts"
        scrolling="no"
      />
    </div>
  ) : (
    <div ref={box} className={`${classes} vector-container`}>
      <iframe
        style={style}
        className={`${styles.vector} vector`}
        title={`SVG object ${nft.token_id}`}
        src={path}
        sandbox="allow-scripts"
        scrolling="no"
        // onLoad={(o)=>{
        //   console.log(o)
        //   o.target.style.height=o.target.contentWindow.document.body.scrollHeight+"px";
        // }}
        // onLoad={
        // 'javascript:(function(o){o.style.height=o.contentWindow.document.body.scrollHeight+"px";}(this));'
        // }
      />
    </div>
  )
}
// svg version:     src={`${src}?author=${_creator_}&viewer=${_viewer_}`}
// iframe version:  src={`https://iframe.teia.art/svg/?src=${src}&creator=${_creator_}&viewer=${_viewer_}`}

export default VectorComponent
