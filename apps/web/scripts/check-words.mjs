// Every word this game's own source can put on a screen, held to the "Words" of uma-platform's docs/ux.md: no ids, no code names,
// nothing unfinished, none of our own words. It runs with `lint`. The shared libraries and the packs are checked where they're made.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { NEVER, playerWords, sayWord, wordProblems } from '@luismlorenzana/uma-kit/checks'

/** A line that's right in this game after all: the whole line or a pattern, and why. */
const ALLOW = []

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const files = ['apps/web/src', 'packages/rules'].map((folder) => join(repo, folder)).filter(existsSync).flatMap((folder) => readdirSync(folder, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile() && /\.tsx?$/.test(e.name) && !/\.test\.|\.d\.ts$/.test(e.name)).map((e) => join(e.parentPath, e.name))).filter((file) => !/[\\/](?:node_modules|dist)[\\/]/.test(file))
const words = files.flatMap((file) => playerWords(ts, relative(repo, file).replaceAll('\\', '/'), readFileSync(file, 'utf8'))), wrong = wordProblems(words, { allow: ALLOW })
for (const problem of wrong) console.error(`${sayWord(problem)}\n  Say ${NEVER.find(({ rule }) => rule === problem.rule)?.instead ?? 'something else'}.`)
console.log(`Words: ${words.length} read, ${wrong.length} a player shouldn't see`)
if (wrong.length) process.exitCode = 1
