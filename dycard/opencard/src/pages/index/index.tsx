import { useCallback, useEffect, useRef, useState } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro, { useCardTaro, useDidHide, useDidShow, useLoad, useUnload } from '@tarojs/taro'
import { navigateToMiniProgram } from '@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard'
import { extractOpenCardLoadData, resolveCardData, type OpenCardLoadData } from '@/services/card-data'
import { localCardData } from '../../../card-data/local-data'
import { draw, hero, labels, type Mode, type Profile } from '@/data/life-birth'
import './index.css'

export default function IndexPage() {
  const taroRef = useRef<openCardTaro>()
  const mounted = useRef(true)
  const started = useRef(false)
  const loaded = useRef(false)
  const payload = useRef<OpenCardLoadData>()
  const [views, setViews] = useState(localCardData.views)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [imageState, setImageState] = useState('pending')
  const [retry, setRetry] = useState(false)
  const [ready, setReady] = useState(false)
  const page = useRef(Taro.getCurrentInstance().page)
  const shown = useRef(false)
  const sent = useRef(false)
  const [visit, setVisit] = useState(0)

  const bootstrap = useCallback(async () => {
    const taro = taroRef.current
    if (!taro || !loaded.current || started.current) return
    started.current = true
    const data = await resolveCardData(taro, payload.current)
    if (!mounted.current) return
    if (data?.views.initial && data.views.expanded) setViews(data.views)
    setReady(true)
  }, [])

  useLoad((...args: unknown[]) => {
    payload.current = extractOpenCardLoadData(
      args[0] as Record<string, unknown> | undefined, args[1] as OpenCardLoadData | undefined
    )
    loaded.current = true
    void bootstrap()
  })
  useCardTaro(taro => {
    taroRef.current = taro
    void bootstrap()
  })
  useDidShow(() => {
    shown.current = true
    if (!sent.current) setVisit(n => n + 1)
  })
  useDidHide(() => { shown.current = false })
  useUnload(() => { mounted.current = false; page.current = null })
  useEffect(() => {
    if (!shown.current || !ready || (!profile && imageState === 'pending') || sent.current || !page.current?.setData) return
    try {
      page.current.setData({ __lynx_timing_actual_tti: { stage: 'game_ready' } })
      sent.current = true
    } catch { /* 部分预览宿主不提供打点 */ }
  }, [visit, ready, imageState, profile])

  function pick(mode: Mode) {
    setRetry(false)
    setProfile(draw(mode, profile))
  }

  async function enter() {
    const taro = taroRef.current
    if (!taro) { setRetry(true); return }
    const path = profile
      ? `pages/index/index?mode=${encodeURIComponent(profile.mode)}&seed=${encodeURIComponent(String(profile.seed))}`
      : 'pages/index/index'
    try {
      await navigateToMiniProgram(taro, { path })
      if (mounted.current) setRetry(false)
    } catch {
      if (mounted.current) setRetry(true)
      try {
        taro.getBusinessLogManager?.()?.error({ event: 'card.navigate.failed', message: JSON.stringify({ stage: 'entry' }) })
      } catch { /* 旧宿主仍允许重试 */ }
    }
  }

  return (
    <View className="widget-root">
      <View className="widget-body" __lynx_timing_flag="__lynx_timing_actual_fmp">
        {profile ? (
          <View className="record" key={profile.seed}>
            <View className="record-line edition">
              <Text className="meta">{`${profile.mode === 'china' ? '中国34省' : '全球24地'}概率池 · 卷号 #${profile.number}`}</Text>
              <View className="redraw" onClick={() => pick(profile.mode)}>
                <Text className="redraw-label">重抽出身</Text>
              </View>
            </View>
            <View className="star-line">
              <View className="thread thread-left" />
              <View className="lozenge" />
              <View className="thread thread-right" />
            </View>
            <View className="identity">
              <View className="record-line">
                <Text className="place">{profile.place}</Text>
                <View className="impression">
                  <View className="birth-seal">
                    <View className="seal-frame">
                      <Text className="seal-label">初生</Text>
                    </View>
                  </View>
                  <Text className="seal-number">{`概率 ${profile.chance}`}</Text>
                </View>
              </View>
              <Text className="details">{`${profile.name} · ${profile.family} · 天赋「${profile.talent}」`}</Text>
              <Text className="anecdote">{profile.note}</Text>
            </View>
            <View className="metrics">
              {[0, 2].map(start => (
                <View key={start} className="record-line metric-row">
                  {[start, start + 1].map(i => (
                    <View key={labels[i]} className="metric">
                      <View className="record-line">
                        <Text className="metric-label">{views.expanded.tags?.[i] || labels[i]}</Text>
                        <Text className="metric-value">{profile.initial[i]}</Text>
                      </View>
                      <View className="track">
                        <View className="ink" style={{ width: `${profile.initial[i]}%` }} />
                      </View>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View className="invitation">
            <View className="visual">
              {imageState === 'error' ? <Text className="place">山海之间，等你落笔</Text> : (
                <View className="art">
                  <View className="scroll-line scroll-top" />
                  <Image className="globe" src={hero} mode="aspectFill"
                    onLoad={() => setImageState('ready')} onError={() => setImageState('error')} />
                  <View className="scroll-line scroll-bottom" />
                </View>
              )}
            </View>
            <View className="prompt-row">
              <View className="lozenge" />
              <Text className="question">{views.initial.subtitle}</Text>
              <View className="lozenge" />
            </View>
            <View className="record-line draws">
              <View className="draw vermilion" onClick={() => pick('world')}>
                <Text className="action-label">抽全球出身</Text>
              </View>
              <View className="draw amber" onClick={() => pick('china')}>
                <Text className="action-label gold-label">抽中国出身</Text>
              </View>
            </View>
          </View>
        )}
      </View>
      <View className="widget-footer">
        <View className={profile ? 'entry vermilion' : 'entry secondary'} onClick={enter}>
          <Text className={profile ? 'action-label' : 'entry-label'}>
            {retry ? '点击重试开启' : profile ? views.expanded.body : views.initial.highlight}
          </Text>
        </View>
      </View>
    </View>
  )
}
