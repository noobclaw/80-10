import { View, Text, Image } from '@tarojs/components'
import Taro, { useDidHide, useDidShow, useLoad, useUnload } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button'
import { CustomNavSpace } from '@/components/custom-nav-space'
import {
  advance, draw, emblem, finish, fromQuery, hero, journalKey, labels, readEntries, scene, stamps,
  type JournalEntry, type Mode, type Profile,
} from '@/data/life-sim'

type Choice = ReturnType<typeof scene>['options'][number]
type Entry = { choice: Choice; age: number; changes: string[] }
const primary = 'ink-button h-12 w-full rounded-xl bg-[#C94A29] text-base font-bold text-white'
const secondary = 'choice-edge h-12 w-full rounded-xl border border-[#c9a268] bg-[#fff9ed] text-base font-semibold text-[#774722]'
const small = 'h-9 rounded-full px-3 text-sm font-medium'
const section = 'letterpress block text-xl font-bold tracking-wide text-[#482a19]'
const ttRuntime: DouyinMiniProgramRuntime | undefined =
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  typeof tt !== 'undefined' ? tt : undefined

function journalIssue(stage: string) {
  try {
    ttRuntime?.getBusinessLogManager?.()?.warn({ event: 'journal.unavailable', message: JSON.stringify({ stage }) })
  } catch { /* 本地手账无需宿主日志即可使用 */ }
}

function Picture({ wide = false, onReady }: { wide?: boolean; onReady?: () => void }) {
  const [failed, setFailed] = useState(false)
  return (
    <View className={wide ? 'aspect-video w-full overflow-hidden rounded-xl' : 'h-20 w-20 shrink-0 overflow-hidden rounded-lg'}>
      {failed ? (
        <View className="flex h-full items-center justify-center bg-[#edd8ac]">
          <Text className="letterpress block text-xl font-bold text-[#9f361e]">山海</Text>
        </View>
      ) : (
        <Image className="block h-full w-full" src={wide ? hero : emblem} mode="aspectFill"
          onLoad={onReady} onError={() => { setFailed(true); onReady?.() }} />
      )}
    </View>
  )
}

function Pools({ start, onReady }: { start: (mode: Mode) => void; onReady: () => void }) {
  return (
    <View className="mt-5">
      <Picture wide onReady={onReady} />
      <View className="mt-7 flex items-center justify-center gap-3">
        <View className="h-px w-10 bg-[#B8822A]" />
        <Text className="block text-sm tracking-widest text-[#895521]">人生手账 · 开卷</Text>
        <View className="h-px w-10 bg-[#B8822A]" />
      </View>
      <Text className="letterpress mt-3 block text-center text-3xl font-bold">80亿分之一重开人生</Text>
      <Text className="mt-3 block text-center text-base leading-7 text-[#765538]">出身随机，接下来的五次选择都由你。</Text>
      <Text className="mb-3 mt-8 block text-sm font-semibold text-[#835528]">选择出生池</Text>
      <Button className={primary} onClick={() => start('world')}>
        <Text className="block">抽全球出身</Text><Text className="ml-2 block text-sm font-normal">· 全球 80 亿</Text>
      </Button>
      <Button className={`${secondary} mt-3`} onClick={() => start('china')}>
        <Text className="block">抽中国出身</Text><Text className="ml-2 block text-sm font-normal">· 中国 34 省</Text>
      </Button>
      <Text className="mt-5 block text-center text-xs leading-5 text-[#836744]">全球池选取 24 个代表地区，概率按池内权重估算。</Text>
    </View>
  )
}

const inscriptions: Record<string, string> = {
  这一生值了: '这生值了',
  逆风翻盘: '逆风翻盘',
  平淡就是福: '平淡是福',
  下局换个地: '换地再启',
}

function BirthPostmark() {
  return (
    <View className="postmark flex shrink-0 items-center justify-center">
      <View className="postmark-ring flex h-14 w-14 items-center justify-center gap-2 rounded-full">
        <View className="h-1 w-1 rotate-45 bg-[#ad782c]" />
        <Text className="letterpress block text-center text-xl font-bold leading-5 text-[#b63b1e]">{'初\n生'}</Text>
        <View className="h-1 w-1 rotate-45 bg-[#ad782c]" />
      </View>
    </View>
  )
}

function Chronicle({ events }: { events: string[] }) {
  return (
    <View className="mt-2">
      {events.map((line, i) => (
        <View className="flex items-center gap-3 py-1" key={line}>
          <View className={`h-2 w-2 shrink-0 rotate-45 ${i === 0 || i === events.length - 1 ? 'bg-[#B63B1E]' : 'bg-[#B8822A]'}`} />
          <Text className="block text-sm leading-6">{line}</Text>
        </View>
      ))}
    </View>
  )
}

function Journal({ entries, back }: { entries: JournalEntry[]; back: () => void }) {
  const [selected, setSelected] = useState('')
  return (
    <View className="mt-7">
      <Text className={section}>我的人生手账</Text>
      <Text className="mt-1 block text-sm text-[#816447]">本机留存最近 8 卷</Text>
      {!entries.length && (
        <View className="mt-16 flex flex-col items-center">
          <Picture />
          <Text className="my-5 block text-base">走完五幕，第一卷就会留在这里。</Text>
          <Button className={primary} onClick={back}>回到这一生</Button>
        </View>
      )}
      {entries.map(item => (
        <View className="journal-row mt-4 py-3" key={item.id}>
          <Button variant="ghost" className="h-auto w-full justify-between px-0 py-1 text-left" size="sm" onClick={() => setSelected(selected === item.id ? '' : item.id)}>
            <Text className="letterpress block text-lg font-bold text-[#4a2816]">{item.title}</Text>
            <View className="flex items-center gap-3">
              <Text className="block text-base font-bold text-[#b43d21]">{`${item.total} 分`}</Text>
              <Text className="block rounded-full bg-[#efe1c7] px-2 py-1 text-xs text-[#765639]">{selected === item.id ? '收起' : '展开'}</Text>
            </View>
          </Button>
          <Text className="mt-1 block text-sm leading-6">{`${item.name} · ${item.place} · ${item.family}`}</Text>
          <View className="mt-1 flex items-center gap-3">
            <Text className="block text-sm leading-6 text-[#92603b]">{`天赋「${item.talent}」`}</Text>
            {item.stamp ? <Text className="stamp-mark block rounded px-2 py-1 text-xs text-[#a43718]">{item.stamp}</Text> : null}
          </View>
          {selected === item.id && <Chronicle events={item.events} />}
        </View>
      ))}
    </View>
  )
}

function Life({ person, synced, restart, save }: {
  person: Profile
  synced: boolean
  restart: (mode: Mode) => void
  save: (item: JournalEntry) => void
}) {
  const [history, setHistory] = useState<Entry[]>([])
  const [values, setValues] = useState(person.initial)
  const [feedback, setFeedback] = useState(false)
  const [result, setResult] = useState<(JournalEntry & ReturnType<typeof finish>) | null>(null)
  const answered = useRef(false)
  const closed = useRef(false)
  const index = history.length - Number(feedback)
  const last = history[history.length - 1]
  const past = history.map(h => h.choice)
  const current = scene(person, past.slice(0, index))
  const other = person.mode === 'china' ? 'world' : 'china'

  function answer(choice: Choice) {
    if (answered.current || closed.current) return
    answered.current = true
    const { next, changes } = advance(person, values, choice)
    setValues(next)
    setHistory([...history, { age: current.age, choice, changes }])
    setFeedback(true)
  }

  function nextScene() {
    if (!answered.current || closed.current) return
    if (history.length === 5) {
      closed.current = true
      const item = {
        ...finish(person, values, past), id: `${person.seed}-${Date.now()}`, name: person.name,
        place: person.place, family: person.family, talent: person.talent, stamp: '',
        events: history.map(h => `${h.age}岁 · ${h.choice.line}`),
      }
      setResult(item)
      save(item)
    } else {
      answered.current = false
      setFeedback(false)
    }
  }

  if (result) return (
    <View className="mt-5">
      <View className="folio rounded-lg px-4 py-5">
        <View className="flex items-center justify-between">
          <Text className="block text-xs tracking-widest text-[#825324]">{`人生卷轴 · 第 ${person.number} 卷`}</Text>
          <Text className="block text-xs text-[#825324]">{person.place}</Text>
        </View>
        <View className="mt-3 flex items-center gap-3">
          <View className="sealed rounded bg-[#C94A29] px-1 py-1">
            <Text className="letterpress block text-sm font-bold leading-4 text-[#fff5d8]">{'落\n印'}</Text>
          </View>
          <Text className="letterpress block text-2xl font-bold">{result.title}</Text>
        </View>
        <View className="mt-3 flex items-center gap-3">
          <Text className="folio-score letterpress block text-6xl font-bold text-[#a33119]">{result.total}</Text>
          <View>
            <Text className="block text-sm font-bold">{`本局综合分 · 逆袭 +${result.growth}`}</Text>
            <Text className="mt-1 block text-sm text-[#9e3d20]">{`超越 ${result.percent}% 平行人生`}</Text>
          </View>
        </View>
        <Text className="letterpress mt-2 block text-sm leading-5 text-[#795330]">此出身共 243 条平行人生轨迹</Text>
        <View className="mt-4 border-t border-[#d9bf8d] pt-4">
          <Text className="letterpress block font-bold">{`${person.name}的五幕编年史`}</Text>
          <Chronicle events={result.events} />
        </View>
        <View className="relative mt-4">
          <Text className="folio-quote letterpress mr-14 block pl-3 text-base font-semibold leading-7 text-[#98391f]">{result.comment}</Text>
          {result.stamp ? (
            <View key={result.stamp} className="stamp-imprint absolute grid grid-cols-2">
              {inscriptions[result.stamp].split('').map(char => (
                <Text key={char} className="letterpress block text-center text-2xl font-bold leading-none">{char}</Text>
              ))}
            </View>
          ) : null}
        </View>
        <Text className="letterpress mb-2 mt-5 block text-sm tracking-widest text-[#765435]">择一枚闲章落款</Text>
        <View className="grid grid-cols-2 gap-2">
          {stamps.map(stamp => (
            <Button key={stamp} variant="outline"
              className={`letterpress h-9 rounded bg-[#fffcf4]/50 px-1 text-sm text-[#704629] ${result.stamp === stamp ? 'slip-selected' : 'slip-idle'}`}
              onClick={() => {
                const updated = { ...result, stamp }
                setResult(updated)
                save(updated)
              }}>{stamp}</Button>
          ))}
        </View>
      </View>
      <Button className={`${primary} mt-5`} onClick={() => restart(person.mode)}>再开一局（换个出身）</Button>
      <Button className={`${secondary} mt-3`} onClick={() => restart(other)}>{`切换${other === 'world' ? '全球' : '中国'}重开`}</Button>
    </View>
  )

  return (
    <View className="mt-5">
      <View className="register flex items-center gap-3 px-3 py-4">
        <BirthPostmark />
        <View className="min-w-0 flex-1">
          <Text className="block text-sm text-[#81491e]">{`初生登记卡 · #${person.number}`}</Text>
          <Text className="letterpress mt-1 block text-xl font-bold">{person.name}</Text>
          <Text className="mt-1 block text-sm font-medium">{`${person.place} · ${person.family}`}</Text>
          <Text className="mt-1 block text-sm leading-5 text-[#a6361a]">{`天赋「${person.talent}」 · 池内概率 ${person.chance}`}</Text>
          {synced ? (
            <View className="mt-1 flex flex-row">
              <Text className="block rounded bg-[#f5e3d4] px-2 py-1 text-xs font-semibold text-[#a6361a]">已同步卡面出身档案</Text>
            </View>
          ) : null}
        </View>
      </View>
      <View className="my-5 flex justify-between">
        {labels.map((label, i) => (
          <View className="w-1/5" key={label}>
            <View className="flex items-center justify-between">
              <Text className="block text-sm text-[#745537]">{label}</Text>
              <Text className="block text-base font-bold">{values[i]}</Text>
            </View>
            <View className="mt-1 h-1 overflow-hidden rounded-full bg-[#e8d9bb]">
              <View className="h-full rounded-full bg-[#B8822A]" style={{ width: `${values[i]}%` }} />
            </View>
          </View>
        ))}
      </View>
      <View className="mt-7 flex items-center justify-between">
        <Text className={`${section} text-2xl`}>{`${current.age}岁 · ${current.title}`}</Text>
        <Text className="block rounded-full bg-[#f5e3d4] px-3 py-1 text-sm font-semibold text-[#a73920]">{`${index + 1}/5`}</Text>
      </View>
      {!feedback ? (
        <View>
          <Text className="mb-5 mt-3 block text-base leading-7">{current.prompt}</Text>
          {current.options.map((choice, i) => (
            <Button variant="outline" key={choice.line}
              className="choice-edge mb-3 h-auto min-h-14 w-full justify-start gap-3 whitespace-normal rounded-xl border border-[#dec49b] bg-[#fffbf2] px-4 py-3 text-left text-base text-[#492b17]"
              onClick={() => answer(choice)}>
              <Text className="letterpress block shrink-0 text-lg font-bold text-[#bd4121]">{['甲', '乙', '丙'][i]}</Text>
              <Text className="block min-w-0 flex-1 leading-6">{choice.line}</Text>
              <Text className="block text-xl text-[#B8822A]">›</Text>
            </Button>
          ))}
        </View>
      ) : (
        <View>
          <Text className="mt-3 block text-sm text-[#7f5333]">{`你选择了「${last.choice.line}」`}</Text>
          <View className="mt-5 border-l-2 border-[#C94A29] pl-4">
            <Text className="letterpress block text-lg font-bold tracking-widest text-[#b63d1e]">朱砂手记</Text>
            <Text className="ruling mt-2 block text-base leading-7">{last.choice.note}</Text>
            <View className="mt-4 flex flex-wrap gap-2">
              {(last.changes.length ? last.changes : ['本次成长项已满格']).map(change => (
                <Text className="block rounded bg-[#f6e2d0] px-2 py-1 text-sm font-semibold text-[#a43718]" key={change}>{change}</Text>
              ))}
            </View>
          </View>
          <Button className={`${primary} mt-6`} onClick={nextScene}>{history.length === 5 ? '展开人生卷轴' : '迈入下一幕'}</Button>
        </View>
      )}
    </View>
  )
}

export default function Index() {
  const [person, setPerson] = useState<Profile | null>(null)
  const [synced, setSynced] = useState(false)
  const [book, setBook] = useState(false)
  const [records, setRecords] = useState<JournalEntry[]>([])
  const [dirty, setDirty] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [painted, setPainted] = useState(false)
  const [visit, setVisit] = useState(0)
  const page = useRef(Taro.getCurrentInstance().page)
  const shown = useRef(false)
  const sent = useRef(false)

  useLoad(query => {
    const linked = fromQuery({ ...Taro.getCurrentInstance().router?.params, ...query })
    setPerson(linked)
    setSynced(!!linked)
    try {
      setRecords(readEntries(Taro.getStorageSync(journalKey)))
    } catch {
      journalIssue('read')
      setDirty(true)
    }
    setLoaded(true)
  })
  useDidShow(() => {
    shown.current = true
    sent.current = false
    setVisit(n => n + 1)
  })
  useDidHide(() => { shown.current = false })
  useUnload(() => { page.current = null })
  useEffect(() => {
    if (!shown.current || !loaded || (!person && !painted) || sent.current || !page.current?.setData) return
    try {
      page.current.setData({ __lynx_timing_actual_tti: { stage: 'game_ready' } })
      sent.current = true
    } catch { /* 打点不影响玩耍 */ }
  }, [visit, painted, loaded, person])

  function storeEntries(items: JournalEntry[]) {
    setRecords(items)
    try {
      const old = readEntries(Taro.getStorageSync(journalKey))
      const merged = [...items, ...old.filter(entry => !items.some(item => item.id === entry.id))].slice(0, 8)
      Taro.setStorageSync(journalKey, merged)
      setRecords(merged)
      setDirty(false)
    } catch {
      journalIssue('write')
      setDirty(true)
    }
  }

  function start(mode: Mode) {
    setSynced(false)
    setBook(false)
    setPerson(draw(mode, person))
    void Taro.pageScrollTo({ scrollTop: 0, duration: 0 })
  }

  return (
    <View className="paper flex min-h-screen flex-col px-4 pb-10 text-[#422814]">
      <CustomNavSpace />
      <View className="mt-2 flex items-center justify-between">
        <View className="flex items-center rounded-full bg-[#efe1c7] p-1">
          <Button variant="ghost" className={`${small} ${book ? 'text-[#765639]' : 'bg-[#fffcf4] font-bold text-[#ac381e]'}`}
            onClick={() => setBook(false)}>这一生</Button>
          <Button variant="ghost" className={`${small} ${book ? 'bg-[#fffcf4] font-bold text-[#ac381e]' : 'text-[#765639]'}`}
            onClick={() => setBook(true)}>{`手账本 (${records.length})`}</Button>
        </View>
        {(person || book) ? (
          <Button variant="ghost" className="h-10 px-1 text-sm text-[#a73a1e]" onClick={() => {
            setBook(false)
            setSynced(false)
            setPerson(null)
          }}>重抽开局</Button>
        ) : null}
      </View>
      {dirty ? <Button className="mt-3 h-10 bg-[#f7dece] text-sm text-[#a3371a]" onClick={() => storeEntries(records)}>手账仅暂存，点此重试读写</Button> : null}
      {book ? <Journal entries={records} back={() => setBook(false)} /> : null}
      <View className={book ? 'hidden' : 'block'}>
        {loaded ? (person ? (
          <Life key={person.seed} person={person} synced={synced} restart={start}
            save={item => storeEntries([item, ...records.filter(r => r.id !== item.id)].slice(0, 8))} />
        ) : <Pools start={start} onReady={() => setPainted(true)} />) : null}
      </View>
    </View>
  )
}
