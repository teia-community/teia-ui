import { motion } from 'framer-motion'
import styles from '@style'

// TODO: I removed color config for now, relying on the theme's bg/fg styles
export const TopBanner = ({ children, color }) => (
  <motion.div
    initial={{ opacity: 0, height: 0 }}
    animate={{ opacity: 1, height: 'auto' }}
    className={styles.banner}
  >
    {children}
  </motion.div>
)
