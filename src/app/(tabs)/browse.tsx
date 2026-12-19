import { BrowseScreen } from '../../features/browse/BrowseScreen'
import { useOpenGame } from '../../features/player/useOpenGame'

export default function BrowseRoute() {
  return <BrowseScreen openGame={useOpenGame()} />
}
