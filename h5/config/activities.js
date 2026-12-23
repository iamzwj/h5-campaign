/**
 * 活动配置（JSON 驱动模板，一期无需拖拽编辑器）
 * 后续接真实后端 BFF 时，改为 fetch('/open/activity/config?activityId=...') 即可
 */
window.WW_ACTIVITIES = {
  'S01-2026-12-bianmin': {
    id: 'S01-2026-12-bianmin',
    badge: '幸福社区计划 · 固定 IP',
    title: '便民服务日 · 暖冬专场',
    subtitle: '签到领体验 · 转盘抽福利 · 一键预约上门服务',
    schedule: '每月第 2 周周六 · 模拟演示',
    communityDefault: '成都 · 万科城臻园（演示）',
    primaryColor: '#007B4F',
    checkinRewards: [1, 2, 4, 8, 16, 32, 64],
    wheelCost: 5,
    prizes: [
      { id: 'p1', label: '10 云朵', type: 'cloud', amount: 10, color: '#FFF8E1', text: '#005C3B', weight: 28 },
      { id: 'p2', label: '免费磨刀券', type: 'coupon', desc: '线下展位凭码核销', color: '#E6F6F0', text: '#005C3B', weight: 18 },
      { id: 'p3', label: '谢谢参与', type: 'none', color: '#F1F5F3', text: '#5D7067', weight: 18 },
      { id: 'p4', label: '半价洗油烟机', type: 'coupon', desc: '住这儿·家服 5 折券', color: '#FFF3C4', text: '#7A5200', weight: 12 },
      { id: 'p5', label: '5 云朵', type: 'cloud', amount: 5, color: '#E6F6F0', text: '#005C3B', weight: 14 },
      { id: 'p6', label: '0元深度保洁', type: 'service', desc: '3小时全屋保洁体验（限量）', color: '#D1FAE5', text: '#065F46', weight: 10 }
    ],
    services: [
      { id: 'svc-clean', name: '油烟机深度清洗', tag: '家服专场', desc: '高温蒸汽拆洗，模拟券后 ¥79', slots: ['周六 09:30', '周六 14:00', '周日 10:00'] },
      { id: 'svc-knife', name: '便民免费磨刀 / 贴膜', tag: '现场体验', desc: '签到后可预约时段免排队', slots: ['周六 10:00', '周六 15:00'] },
      { id: 'svc-check', name: '全屋免费安全检测', tag: '研选家', desc: '水电/墙面/渗漏基础排查', slots: ['周六 14:30', '周日 14:00'] }
    ]
  },
  'S02-2026-12-cloud': {
    id: 'S02-2026-12-cloud',
    badge: '每月 28 日 · 权益峰值日',
    title: '云朵福利日 · 福利加倍拿',
    subtitle: '模拟口径：10 云朵 = 1 元 · 7 日递增签到 · 大转盘抽奖',
    schedule: '每月 28 日 20:00 开抢 · 模拟演示',
    communityDefault: '全国联网社区（演示）',
    primaryColor: '#0F6E56',
    checkinRewards: [1, 2, 4, 8, 16, 32, 64],
    wheelCost: 5,
    prizes: [
      { id: 'c1', label: '5 云朵', type: 'cloud', amount: 5, color: '#ECF8F3', text: '#0F6E56', weight: 30 },
      { id: 'c2', label: '物业费立减10元', type: 'coupon', desc: '缴费抵扣模拟券', color: '#EFF5FF', text: '#0B57D0', weight: 18 },
      { id: 'c3', label: '20 云朵', type: 'cloud', amount: 20, color: '#ECF8F3', text: '#0F6E56', weight: 14 },
      { id: 'c4', label: '谢谢参与', type: 'none', color: '#F1F5F9', text: '#64748B', weight: 16 },
      { id: 'c5', label: '家服20元券', type: 'coupon', desc: '满 99 可用（模拟）', color: '#FFF6E8', text: '#B54708', weight: 14 },
      { id: 'c6', label: '88 云朵', type: 'cloud', amount: 88, color: '#F4F0FF', text: '#6D28D9', weight: 8 }
    ],
    services: [
      { id: 'svc-ac', name: '1云朵抢空调清洗券', tag: '限量秒杀', desc: '仅限演示流程，不产生真实扣款', slots: ['今晚 20:00', '明日 20:00'] },
      { id: 'svc-house', name: '3小时全屋保洁预约', tag: '会员专享', desc: '预约后模拟生成家服工单', slots: ['周六 09:30', '周日 14:00'] }
    ]
  }
};
