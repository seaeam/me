import type { CampusPlace, Words } from '../page-types'

export const welcomeGuide =
  'https://github.com/RedrockTeam/welcome-2019-PC/blob/d890ed7a05814c9fc833a66ae1f9fbdd47815b8e/src/'

export function heightNote(p: CampusPlace | null, words: Words) {
  if (!p) return ''
  if (
    p.heightSource === 'estimated-storeys' &&
    p.mappedHeight != null &&
    p.levels
  )
    return words(
      `地图标注 ${p.levels} 层、总高 ${p.mappedHeight} 米，折算后每层仅 ${p.mappedHeight / p.levels} 米。剖面保留地图层数，参考历史设计资料按每层 ${p.storeyEstimate} 米绘制，总高估算为 ${p.height} 米。实际楼高待核实。`,
      `The map lists ${p.levels} storeys in ${p.mappedHeight} m, just ${p.mappedHeight / p.levels} m per storey. The cutaway keeps the mapped floor count and uses ${p.storeyEstimate} m per storey from historical design guidance. The resulting ${p.height} m height is an estimate.`,
    )
  if (p.id === 'chunhua-qiushi-square')
    return words(
      '二教和老图书馆之间是春华秋实广场。铺地、草坪和步行通道参照公开卫星影像，银杏与矮台参照 2018 年迎新照片。树位、边界和踏步尺寸为估算。模型在矮台上设计了银杏叶雕塑，台前铺扇形石带，两侧设坐阶。',
      'Chunhua Qiushi Square lies between Teaching Building 2 and the Old Library. Public satellite imagery shows the paving, lawns and walk. A 2018 welcome photograph shows ginkgo trees and a low stepped platform. Tree positions, boundaries and step dimensions are estimated. The model adds a folded ginkgo-leaf sculpture on the platform, fan-shaped bands of stone in front and stepped seating on either side.',
    )
  if (p.id === 'chongwen-gate')
    return words(
      '崇文门是老校门。横廊、双高柱和临街校名参照 2020 年照片绘制。位置依据拍摄方向及崇文门站估算。临街访客窗口、置物台和校内侧返校登记窗的布置为示意。',
      'Chongwen Gate is the old campus entrance. Its canopy, twin piers and street-facing university name follow a 2020 photograph. The camera bearing and the shuttle stop locate the gate approximately. The street-side visitor window, bag shelf and campus-side check-in counter are illustrative.',
    )
  if (p.id === 'tengfei-gate')
    return words(
      '双弧梁、斜柱和三角校徽参考腾飞门的实景照片。位置、跨度和高度为估算。模型在校徽外侧布置导览图和等候椅。',
      'The twin curved beams, inclined pier and triangular crest follow the Tengfei Gate photograph. Placement is estimated from the photograph and public map. The span and height are illustrative. A modelled campus map and bench sit beyond the crest.',
    )
  if (p.heightSource === 'documented-minimum')
    return words(
      `校方资料列有第 ${p.levels} 层的房间，模型画到这一层。横向带窗、端墙窄窗和屋顶挑出的三角桁架参考实景照片。总高度和退台尺寸为估算。`,
      `Published university room numbers extend to floor ${p.levels}, the highest floor shown in the model. The ribbon windows, narrow end-wall windows and projecting roof truss follow a photograph. Overall height and setbacks are estimated.`,
    )
  if (p.name === '重庆邮电大学雨红莲')
    return words(
      '外墙的砖缝、多格窗、挑檐和白字铭牌参考了雨红莲的实景照片。屋脊高度和窗距为估算。',
      'Brickwork, divided windows, overhanging eaves and the white nameplate follow the exterior photograph. Roof pitch and window spacing are estimated.',
    )
  if (p.poolOutlines)
    return words(
      '两座长池各约 50 米 × 25 米，每池按影像中可辨的十条泳道标线绘制。西池比东池略靠北，东池北端另有一处弧形小池。树冠遮挡处的岸线和池岸标高为估算，小池用途待核实。西池南端的双层跳台、训练区浮绳和两个长池北端的出发台均为模拟布置。',
      'The two long pools measure roughly 50 × 25 m in the imagery, with ten visible lane markings apiece. The west pool sits slightly farther north. A separate curved pool lies north of the east pool. Its use is unverified. Deck elevation and edges obscured by trees are estimated. The diving tower and cordoned training area at the south end of the west pool, and the starting blocks at the north ends of both pools, are illustrative additions.',
    )
  if (p.basins)
    return words(
      '两座室外标准游泳池的位置与排列参考校园引导图。池岸标高、尺寸与泳道数为估算。',
      'The campus guide shows two outdoor pools side by side. Deck elevation, pool dimensions and lane counts are estimated.',
    )
  if (p.tennisCenters)
    return words(
      '校车底图在数字图书馆北侧标出中心网球场。卫星影像可辨四片场地，位置和朝向据此估算。单双打场线和球网按国际网联规则绘制。',
      'The shuttle map places Central Tennis Courts north of the Digital Library. Four courts are visible in satellite imagery, which was used to estimate their positions and orientation. Singles and doubles lines and nets follow ITF rules.',
    )
  if (p.use === 'tennis')
    return words(
      '公开地图将这块约 18 米 × 10 米的用地标为网球场。场线和球网的位置待核实。短场对练使用示意的便携矮网。',
      'The public map labels this roughly 18 m × 10 m site as a tennis court. Its markings and net position are unconfirmed. The short-court practice uses an illustrative portable net.',
    )
  if (p.courtsIllustrated)
    return words(
      '公开地图标出桂花篮球场的用地轮廓。模型在轮廓内布置两块标准全场，篮架、标线、场灯、休息长椅和自动售卖机的位置均为示意。',
      'The public map provides the outline of Guihua Basketball Courts. The two regulation courts, baskets, markings, lights, benches and vending machine are illustrative.',
    )
  if (p.courts)
    return words(
      '九块球场的中心取自公开地图。场线和篮架按标准篮球场尺寸绘制，朝向和台面标高为估算。',
      'The nine court centres come from the public map. Court lines and baskets use regulation dimensions. Orientation and terrace elevation are estimated.',
    )
  if (p.events) {
    const stand =
      p.name === '太极运动场'
        ? words(
            '西侧带顶看台分为七个座区，中央主席台后方还有座席。',
            'The covered west stand has seven seating sections, with seats behind the central platform.',
          )
        : words(
            '东侧主席台有顶棚，两翼是露天阶梯看台。',
            'The east stand has a roof over the central platform and open terraces on either side.',
          )

    return (
      stand +
      words(
        '看台排数、座位数和高度为估算。',
        ' Row counts, seat counts and stand heights are estimated. ',
      ) +
      words(
        '田赛项目的位置取自公开地图。投掷圈、沙坑和起跳板参照田径场地规则绘制，朝向与助跑道长度为估算。',
        'The public map locates the field events. Throwing circles, pits and take-off boards follow athletics facility guidelines. Their orientation and the runway lengths are estimates.',
      )
    )
  }
  if (p.kind === 'sport')
    return words(
      '场地轮廓取自公开地图，划线为示意。',
      'Mapped field outline with illustrative markings.',
    )
  if (p.storeyPhoto)
    return words(
      `宿管会外观照片上可辨至少 ${p.levels} 层。模型绘出这 ${p.levels} 层，层高为估算。`,
      `At least ${p.levels} storeys are visible in the residence photograph. The model shows these floors with estimated storey heights.`,
    )
  if (p.name === '明理苑2舍')
    return words(
      '校方报道列有 626 寝室。模型据室号推定至少六层，层高为估算。',
      'The university reports a room numbered 626. The model infers at least six storeys from that number. Storey height is estimated.',
    )
  if (p.levelsSource === 'dining-licence')
    return words(
      '餐饮许可记载莘莘美食城位于兴业苑食堂三楼。模型把热食、冷食和饮品档口布置在共享餐座两侧，店面位置、数量和层高为估算。',
      'The food service licence places Shenshen Food Court on the third floor of Xingye Dining Hall. Hot-food, cold-food and drink stalls flank shared tables in the model. The number and location of stalls and storey heights are estimated.',
    )
  if (p.levelsSource === 'published-minimum')
    return words(
      '公开资料可确认至少 ' +
        p.levels +
        ' 层，模型按这个层数绘制。层高为估算。',
      'Public records confirm at least ' +
        p.levels +
        ' storeys. The model shows that many, with estimated storey heights.',
    )
  if (p.heightSource === 'published-levels')
    return words(
      '模型绘出公开资料可确认的 ' + p.levels + ' 个餐饮楼层，层高为估算。',
      'The model shows ' +
        p.levels +
        ' documented dining floors. Storey heights are estimated.',
    )
  if (p.heightSource === 'levels')
    return words(
      '地图记录 ' + p.levels + ' 层，模型高度按层数估算。',
      'Mapped as ' +
        p.levels +
        ' storeys. Height estimated from the storey count.',
    )
  if (p.heightSource === 'mapped')
    return words(
      '地图标注高度 ' + p.height + ' 米。',
      'Mapped height ' + p.height + ' m.',
    )
  if (p.heightSource === 'satellite' && p.height != null)
    return words(
      '卫星模型估高约 ' + Math.round(p.height) + ' 米。',
      'Satellite height estimate of about ' + Math.round(p.height) + ' m.',
    )

  return words(
    '公开地图提供了轮廓，楼高待核实。',
    'Mapped footprint. Building height is unverified.',
  )
}
