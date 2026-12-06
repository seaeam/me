<script setup lang="ts">
import { useCampusPage } from '../../hooks/use-campus-page'

const {
  locale: { words },
  scene: { active },
} = useCampusPage()
</script>

<template>
  <p v-if="active?.events">
    <a :href="'https://www.openstreetmap.org/' + active.id">{{
      words('运动场地图', 'Stadium map')
    }}</a>
    ·
    <a
      href="https://worldathletics.org/about-iaaf/documents/technical-information"
      >{{ words('世界田联场地手册', 'World Athletics facilities manual') }}</a
    >
  </p>
  <p v-if="active?.tennisCenters">
    <a
      href="https://cdn.redrock.team/schoolbus/33c404bc3634b1c266c74e3a8753e2df.png"
      >{{ words('校车底图', 'Campus shuttle map') }}</a
    >
    ·
    <a
      href="https://www.arcgis.com/apps/mapviewer/index.html?layers=10df2279f9684e4a9f6a7f08febac2a9&amp;center=106.60266,29.53857&amp;level=19"
      >{{ words('场地影像', 'Court imagery') }}</a
    >
    ·
    <a
      href="https://www.itftennis.com/media/7221/2026-rules-of-tennis-english.pdf"
      >{{ words('国际网联场地规则', 'ITF court rules') }}</a
    >
  </p>
  <p v-else-if="active?.use === 'tennis'">
    <a :href="'https://www.openstreetmap.org/' + active.id">{{
      words('查看场地轮廓', 'Mapped field outline')
    }}</a>
  </p>
  <p v-if="active?.courtCenters">
    {{
      words(
        '公开地图在场地内分别标注了九块室外篮球场，每块有两个篮筐。模型按 28 米 × 15 米的全场布线，篮圈距场面 3.05 米。场边高杆灯的位置和开灯时段为模拟。晚间收场后，队员离开球场再熄灯。',
        'The public map marks nine outdoor courts, each with two baskets. The model uses a 28 m × 15 m playing area with the rims 3.05 m above the surface. Pole positions and lighting hours are illustrative. After evening play ends, the lights stay on until the players leave the courts.',
      )
    }}
    <a href="https://www.openstreetmap.org/way/635792847">{{
      words('球场位置', 'Court locations')
    }}</a>
    ·
    <a href="https://www.openstreetmap.org/node/14325414229">{{
      words('单场记录', 'Individual court record')
    }}</a>
    ·
    <a
      href="https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2024-v10a.pdf"
      >{{ words('国际篮联场地规则', 'FIBA court rules') }}</a
    >
  </p>
  <p v-if="active?.standRoof">
    {{
      words(
        '西看台顶棚的四角按卫星影像定位，南北长约 145 米，东西宽约 23 米。后檐临池边道路，座席和主席台面向跑道。',
        'The west stand roof spans about 145 m north to south and 23 m across, based on its four corners in the imagery. The rear eave faces the road beside the pools. The seats and central platform face the track.',
      )
    }}
    <a
      href="https://www.arcgis.com/apps/mapviewer/index.html?layers=10df2279f9684e4a9f6a7f08febac2a9&amp;center=106.60533,29.53575&amp;level=19"
      >{{ words('太极西看台卫星影像', 'Taiji west stand imagery') }}</a
    >
  </p>
  <p v-if="active?.basins">
    {{
      words(
        '模拟开放时段为 07:00 至 21:00。两个长池各有学生分道往返，阵雨或闭场前会先游到池端休息。',
        'In the simulation the pools open from 07:00 to 21:00. Students swim laps in separate lanes and stop at the end wall before showers or closing time.',
      )
    }}
    <template v-if="active.poolOutlines">
      {{
        words(
          '长池两端的转身横线长 1 米，距池端 2 米，参照世界泳联的标线规则。',
          'The model follows World Aquatics lane markings, with a 1 m crossbar 2 m from each end wall.',
        )
      }}
      <a
        href="https://www.arcgis.com/apps/mapviewer/index.html?layers=10df2279f9684e4a9f6a7f08febac2a9&amp;center=106.60482,29.53625&amp;level=19"
        >{{ words('泳池卫星影像', 'Pool imagery') }}</a
      >
      ·
      <a
        href="https://resources.fina.org/fina/document/2025/06/26/330175ce-12b8-42e1-84bf-65cb5ed063e0/Competition-Regulations_June-2025_Clean-updated-25.06.2025-.pdf#page=92"
        >{{ words('世界泳联泳道标线规则', 'World Aquatics lane markings') }}</a
      >
      ·
    </template>
    <a
      href="https://www.siemenscup-cimc.org.cn/uploadEditor/202306_2708/file/20230621/【竞赛通知】教育部2023年第十七届CIMC“西门子杯”中国智能制造挑战赛全国初赛西部五赛区（重庆邮电大学）竞赛通知6382296749292190751733177.pdf#page=5"
      >{{ words('赛事校园引导图', 'Tournament campus map') }}</a
    >
    ·
    <a href="https://www.gccrcjob.com/detailsgc.aspx?aid=6749">{{
      words('体育学院设施简介', 'Sports department facilities')
    }}</a>
  </p>
  <p v-if="active?.sportsFloors">
    {{
      words(
        '校方记录了一楼乒乓球馆、二楼篮球馆。体育学院简介列有三块篮球场。球台数量、场地朝向、层高和训练区位置为估算。',
        'University records place table tennis on the ground floor and basketball upstairs. The sports department lists three basketball courts. Table count, court orientation, storey heights and training area locations are estimated.',
      )
    }}
    <a href="https://www.chinakaoyan.com/info/article/id/468091.shtml">{{
      words('校方报到通知', 'University registration notice')
    }}</a>
    ·
    <a href="https://www.gccrcjob.com/detailsgc.aspx?aid=6749">{{
      words('体育学院设施简介', 'Sports department facilities')
    }}</a>
    ·
    <a href="https://cq.weather.com.cn/zt/tqzt/1962901.shtml">{{
      words('体育学院与场馆位置', 'School and hall location')
    }}</a>
  </p>
</template>
