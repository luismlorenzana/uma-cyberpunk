#!/usr/bin/env node
// The old command now installs the source-free canon handoff beside the existing story files.
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

async function main() {
  const { values } = parseArgs({ options: { check: { type: 'boolean' }, offline: { type: 'boolean' } } })
  const platform = resolve(process.env.UMA_PLATFORM ?? resolve(root, '../uma-platform'))
  const source = pathToFileURL(resolve(platform, 'scripts/ranker/import-canon-book.mjs')).href
  const { importCanonBook } = await import(source)
  console.log(JSON.stringify(await importCanonBook({ world: 'uma-cyberpunk', platform, content: process.env.UMA_CYBER_STORIES ? resolve(process.env.UMA_CYBER_STORIES, '..') : undefined, check: values.check })))
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main().catch(error => { console.error(error.message); process.exitCode = 1 })
}

// Historical transforms are kept for testing old pack compatibility. The importer never runs them.
export function castFromPlan(plan, earlier = []) {
  if (plan?.kind !== 'tier-plan' || !Array.isArray(plan.boards)) throw new Error('Not the Ranker’s plan (kind tier-plan)')
  const board = (id) => plan.boards.find((b) => b.id === id)?.order ?? []
  const franchiseRankings = plan.rankerCanon?.franchiseRankings
  const ranks = new Map()
  const isOfficialTier = (tier) => /^T[1-4]$/.test(tier)
  for (const { id: board, tiers } of franchiseRankings ?? []) {
    for (const { tier, slots } of tiers) {
      for (const { spot, pick } of slots) {
        if (!pick) continue
        const key = Number.isSafeInteger(pick.outfitId) ? pick.outfitId : pick.id
        const previous = ranks.get(key)
        if (!previous || (isOfficialTier(tier) && !isOfficialTier(previous.tier))) {
          ranks.set(key, { board, tier, spot })
        }
      }
    }
  }
  const slotPosition = ({ tier, spot }) => (Number(tier.slice(1)) - 1) * 10 + spot
  const umas = [], seen = new Set()
  for (const e of board('umas')) {
    if (!Number.isSafeInteger(e.batch) || !Number.isSafeInteger(e.outfitId)) continue // F and the unranked are in no batch
    const rank = ranks.get(e.outfitId)
    umas.push({ outfit: e.outfitId, characterId: e.characterId, identity: e.identity ?? String(e.characterId), name: e.name, title: e.title ?? '',
      tier: rank?.tier ?? e.tier, batch: e.batch, order: rank ? slotPosition(rank) : e.order,
      sister: e.sister === true, playstyle: e.playstyle ?? null, board: 'umas', ...(rank ? { franchiseRank: rank } : {}) })
    seen.add(e.outfitId)
  }
  if (franchiseRankings) umas.sort((a, b) => Number(!a.franchiseRank) - Number(!b.franchiseRank) || a.order - b.order)
  for (const e of board('npcs')) {
    if (!Number.isSafeInteger(e.defaultOutfit) || seen.has(e.defaultOutfit)) continue
    umas.push({ outfit: e.defaultOutfit, characterId: e.characterId, identity: String(e.characterId), name: e.name, title: '', tier: e.tier, batch: null, order: e.order, sister: false, playstyle: e.playstyle ?? null, board: 'npcs' })
    seen.add(e.defaultOutfit)
  }
  const heroines = [], known = new Set()
  const add = (id, name, franchise) => {
    if (known.has(id)) return
    known.add(id)
    const rank = ranks.get(id)
    heroines.push({ id, name, franchise: franchise ?? '', board: rank?.board ?? 'none', tier: rank?.tier ?? '', ...(rank ? { franchiseRank: rank } : {}) })
  }
  for (const { tiers } of franchiseRankings ?? []) for (const { slots } of tiers) for (const { pick } of slots) {
    if (pick && !Number.isSafeInteger(pick.outfitId)) add(pick.id, pick.name, pick.franchise)
  }
  for (const x of earlier) add(x.id, x.name, x.franchise)
  const revision = plan.boards.find((b) => b.id === 'umas')?.revision ?? null
  if (franchiseRankings) {
    const boardOrder = new Map(franchiseRankings.map(({ id }, index) => [id, index]))
    heroines.sort((a, b) => {
      if (!a.franchiseRank || !b.franchiseRank) return Number(!a.franchiseRank) - Number(!b.franchiseRank)
      return boardOrder.get(a.franchiseRank.board) - boardOrder.get(b.franchiseRank.board)
        || slotPosition(a.franchiseRank) - slotPosition(b.franchiseRank)
    })
  }
  return { umas, heroines, ranker: { boardRevision: revision, profilesRevision: plan.profilesRevision ?? null, generatedAt: plan.generatedAt ?? null,
    ...(franchiseRankings ? { franchiseRankings: franchiseRankings.map(({ id, label, franchise, tiers }) => ({ id, label, franchise, tiers })) } : {}) } }
}

/** The pictures another pack holds for these ids: an Uma's only when it shows this very outfit. */
export function picturesFrom(questPack, cast) {
  const heroes = new Map(), others = new Map()
  for (const c of questPack?.characters ?? []) (c.role === 'hero' ? heroes.set(c.outfit?.id, c) : others.set(c.id, c))
  let found = 0
  const take = (record, source) => { if (source?.images && Object.keys(source.images).length) { record.images = { ...source.images }; found++ } }
  for (const u of cast.umas) take(u, heroes.get(u.outfit))
  for (const x of cast.heroines) take(x, others.get(x.id))
  return found
}

const RANKER_IMAGE = /^assets\/[A-Za-z0-9._/-]+\.(png|webp|jpg)$/

/** For each heroine, the pictures she still lacks (her face, figure art and splash) from the Ranker's mirror (`units`
 * are its catalog and imports, each with `images` relative to the mirror). Sets her images and returns the copies. */
export function picturesFromRanker(units, cast) {
  const byId = new Map((units ?? []).map((u) => [u.id, u.images ?? {}]))
  const copies = []
  for (const x of cast.heroines) {
    const images = { ...(x.images ?? {}) }
    let added = false
    for (const kind of ['face', 'art', 'splash']) {
      if (images[kind]) continue
      const from = byId.get(x.id)?.[kind]
      const ext = typeof from === 'string' && RANKER_IMAGE.test(from) && !from.includes('..') ? RANKER_IMAGE.exec(from)[1] : null
      if (!ext) continue
      images[kind] = `images/${x.id}-${kind}.${ext}`
      copies.push({ from, to: images[kind] })
      added = true
    }
    if (added) x.images = images
  }
  return copies
}

/** The profiles' facts, from Uma Studio's data: a sister's own profile (the Ranker's `profiles.json`), each Uma's
 * personality and story tags (uma-quest's `tags.json`, by the Ranker's identity), and each heroine's details from her
 * franchise's import (or the catalog's source tier). Pure; returns how many records gained something. */
export function profilesFrom({ sisters, tags, units }, cast) {
  const sisterBy = new Map((sisters ?? []).map((s) => [s.outfitId, s]))
  const vocab = (list) => new Map((list ?? []).map((v) => [v.id, v.name]))
  const names = { class: vocab(tags?.vocabularies?.classes), personality: vocab(tags?.vocabularies?.personalities), story: vocab(tags?.vocabularies?.storyTypes) }
  const unitBy = new Map((units ?? []).map((u) => [u.id, u]))
  let found = 0
  for (const u of cast.umas) {
    const about = {}
    const s = sisterBy.get(u.outfit)
    if (s) about.sister = { relation: String(s.relation ?? ''), era: String(s.age ?? ''), text: String(s.profile ?? '') }
    const t = tags?.umas?.[u.identity]
    if (t) {
      const picked = ['class', 'personality', 'story'].filter((k) => typeof t[k]?.id === 'string')
      if (picked.length) about.tags = Object.fromEntries(picked.map((k) => [k, { id: t[k].id, name: names[k].get(t[k].id) ?? t[k].id, why: String(t[k].why ?? '') }]))
    }
    if (Object.keys(about).length) { u.about = about; found++ }
  }
  for (const x of cast.heroines) {
    const src = unitBy.get(x.id)
    const details = (Array.isArray(src?.details) ? src.details : src?.sourceTier ? [src.sourceTier] : []).filter((d) => typeof d === 'string')
    if (details.length) { x.details = details; found++ }
  }
  return found
}
