import {
  formatLat,
  formatLon,
  isEastern,
  isNorthern,
  type LandIndex,
  type LonLat,
} from './geo'
import type { DetailsModel } from './types'

export function describePlace(point: LonLat, land: LandIndex): DetailsModel {
  const onLand = land.isLand(point.lon, point.lat)
  const hemisphere = `${isNorthern(point.lat) ? '北' : '南'}半球 · ${
    isEastern(point.lon) ? '东' : '西'
  }经`
  return {
    title: onLand ? '陆壳' : '洋壳',
    kind: 'place',
    rows: [
      { label: '纬度', value: formatLat(point.lat) },
      { label: '经度', value: formatLon(point.lon) },
      { label: '壳类型', value: onLand ? '大陆地壳' : '海洋地壳' },
      { label: '半球', value: hemisphere },
    ],
    note: '示意数据 · 非官方地图',
  }
}
