import { LibraryScreen } from '../../features/library/LibraryScreen'
import { useOpenGame } from '../../features/player/useOpenGame'

export default function LibraryRoute() {
  return <LibraryScreen openGame={useOpenGame()} />
}
