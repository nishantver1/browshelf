import type { Details } from '../../database/repository'
export type CatalogGame = Details & {
  id: string
  description: string
  tags?: string[]
  coverUrl?: string
  daily?: boolean
}
export type Catalog = {
  schemaVersion: 1
  id: string
  name: string
  description: string
  author: string
  homepage?: string
  version: string
  updatedAt: string
  games: CatalogGame[]
}
export type Validators = { etag: string | null; modified: string | null }
export type Source = Validators & {
  url: string
  enabled: boolean
  refreshedAt: number
  revision: string
  catalog: Catalog
}
