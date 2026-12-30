import type { CardData } from './types'

export const localCardData: CardData = {
  contractVersion: '1.0',
  displayMode: 'custom',
  views: {
    initial: {
      title: '出生档案',
      subtitle: '80亿人里随机落地，你会出生在哪？',
      highlight: '直接开启这一生',
    },
    expanded: {
      title: '初生印',
      body: '开启这一生',
      tags: ['健康', '幸福', '学识', '人脉'],
    },
  },
}
