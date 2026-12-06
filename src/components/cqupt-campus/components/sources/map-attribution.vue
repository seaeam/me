<script setup lang="ts">
import { welcomeGuide } from '../../data/campus-notes'
import { useCampusPage } from '../../hooks/use-campus-page'

const {
  locale: { words },
} = useCampusPage()
</script>

<template>
  <p>
    <a href="https://faculty.cqupt.edu.cn/yujianhang/zh_CN/index.htm">{{
      words('信科大楼层数依据', 'Source for the tower’s minimum storey count')
    }}</a>
    ·
    <a href="https://m.bjnews.com.cn/detail/159853308815341.html">{{
      words(
        '校方绘制的主塔与裙楼轮廓',
        'University illustration of the tower and podium',
      )
    }}</a>
    ·
    <a href="https://h5.cqliving.com/info/detail/14490112.html?cid=14490112">{{
      words('信科大楼立面照片', 'Photograph of the tower façade')
    }}</a>
    ·
    <a href="https://m.cetv.cn/p/587460.html">{{
      words('太极运动场看台实景', 'Taiji grandstand photograph')
    }}</a>
    ·
    <a
      href="https://www.cqgh.org/web/article/1471948156494479360/web/content_1471948156494479360.html"
      >{{ words('风华运动场实景', 'Fenghua track photograph') }}</a
    >
  </p>
  <p>
    {{
      words(
        '校园轮廓和道路采用 2026 年 12 月 4 日下载的公开地图，模拟也从当天开始。晨昏按南山校区经纬度和北京时间推算，采用水平地平线。建筑、林地与运动场按米制坐标绘制，外立面、树木、场地标线、路灯位置与照明范围为示意。人物、班次、活动出入口、楼梯、室内陈设和校园活动为虚构模拟。',
        'Campus outlines and roads come from the map retrieved on 4 December 2026, the opening date of the simulation. Dawn and dusk use the coordinates of the Nanshan campus, China Standard Time and a level horizon. Buildings, woodland and playing fields are mapped in metres. Façades, trees, court markings, lamp positions and the areas they light are illustrative. People, services, entrances used by simulated visitors, stairs, room furnishings and daily activities are fictional.',
      )
    }}
  </p>
  <p>
    {{
      words(
        '四条校车线路的站名、站序和运营时段（07:30 至 22:00）取自掌上重邮。四条线都有往返班次。1 号线、2 号线分别增设经过留学生楼、国际学院的模拟区段，校车由北校门进出。3 号线在后勤处路口和南部校区十字路口双向停靠。全线图的往返虚线按公开道路推算，沿各自的行车方向靠右绘制。“模拟停靠”区段共覆盖九个站点。切换区段和方向，可以查看乘客等车的那一侧。其余站标采用掌上重邮公布的坐标。出入校路线、班次和客流为模拟。工作日上午、午间和傍晚的班车通常更满，休息日客流较少。车上人数包含在这一段上下车的乘客和从上一段坐过来的乘客。发班时为末站上下客预留时间，收班后校车会继续驶出地图。',
        'Stop names, order and service hours (07:30–22:00) come from Handheld CQUPT. All four routes run in both directions. Additional sections of lines 1 and 2 serve the International Student Residence and International College respectively, entering and leaving through the North Gate. In the south, line 3 serves Logistics Office Junction and South Campus Junction in both directions. On the route map, dashes follow the estimated right-hand lane in each direction. The sections listed under “Simulated stops” serve nine distinct stops. Choose a section and direction to locate its boarding kerb. Other markers use the coordinates published by Handheld CQUPT. Gate approaches, departures and passenger numbers are simulated. Shuttles are usually busier on workday mornings, around lunch and in the late afternoon. Weekends and holidays tend to be quieter. The onboard count includes local passengers and those riding through from earlier stops. Departures allow time for boarding and alighting at the last stop. Coaches can leave the map after service hours.',
      )
    }}
    <a href="https://be-prod.redrock.cqupt.edu.cn/schoolbus/map/line">{{
      words('校车线路表', 'Campus shuttle route data')
    }}</a>
  </p>
  <p>
    {{
      words(
        '文峰图书馆已投入使用。学习资源中心地上七层、地下一层，核准总建筑面积为 38,088 平方米。新馆的占地轮廓仍待核实。',
        'Wenfeng Library has opened. The learning resources centre has seven storeys above ground and one below, with 38,088 m² of approved gross floor area. Its footprint still needs verification.',
      )
    }}
    <a
      href="https://jjc.cqupt.edu.cn/info/1183/1962.htm"
      target="_blank"
      rel="noopener"
      >{{ words('校方公告', 'University notice') }}</a
    >
    ·
    <a
      href="https://fzggw.cq.gov.cn/zfxxgk/fdzdgknr/xzxk/xzxkjg/202006/t20200610_7559545.html"
      target="_blank"
      rel="noopener"
      >{{ words('项目批复', 'Project approval') }}</a
    >
    ·
    <a
      href="https://jkq.cq.gov.cn/zwxx/jkdt/202605/t20260528_15713135_wap.html"
      >{{
        words('新馆层数依据', 'Source for the new library’s storey count')
      }}</a
    >
    ·
    <a href="https://gis.cqupt.edu.cn/" target="_blank" rel="noopener">{{
      words('校方可视化校园', 'Official campus map')
    }}</a>
  </p>
  <ul>
    <li>
      <a
        href="https://www.cqupt.edu.cn/__local/6/77/35/030BC5BB3EB8D927D67ABDA31ED_023C1745_1C0152.pdf?e=.pdf#page=12"
        >{{
          words(
            '校方记载的老图书馆与数字图书馆',
            'University record of the Old Library and Digital Library',
          )
        }}</a
      >
      ·
      <a href="https://www.openstreetmap.org/way/1004917475">{{
        words('老图书馆的地图轮廓', 'Mapped library footprint')
      }}</a>
    </li>
    <li>
      <a
        href="https://k.sina.cn/article_7054766337_p1a47f310100100wp87.html?from=edu"
        target="_blank"
        rel="noopener"
        >{{
          words(
            '数字图书馆正面照片（第 4 张）',
            'Digital Library façade (photo 4)',
          )
        }}</a
      >
      ·
      <a href="https://xxb.cqupt.edu.cn/2023/img/01.jpg">{{
        words('校方两翼外观照片', 'University photograph of both wings')
      }}</a>
      ·
      <a
        :href="
          welcomeGuide + 'assets/img/Landscape/youyuanfengguang/数字图书馆.png'
        "
        >{{
          words(
            '红岩迎新网入口树池照片',
            'Entrance garden in the Redrock welcome guide',
          )
        }}</a
      >
      ·
      {{
        words(
          '数字图书馆的斜向玻璃幕墙与新行政楼围合成广场。面对入口，左手边的树池里立着球形庭院灯。读者沿铺装步道走到雨棚下进馆。两翼分界、门洞宽度、铺装标高及树木和灯位均为估算。',
          'The glazed front of the Digital Library and the administration wing enclose a forecourt. Globe lamps stand in the planting bed to the left of the entrance. Readers follow the paved walk to the canopy. The boundary between wings, doorway width, paving elevation, and positions of trees and lamps are estimated.',
        )
      }}
    </li>
    <li>
      <a
        href="https://www.ichongqing.info/education/chongqing-university-of-posts-and-telecommunications/"
        target="_blank"
        rel="noopener"
        >{{ words('雨红莲外观照片', 'Yuhonglian exterior photograph') }}</a
      >
      · iChongqing
    </li>
    <li>
      <a
        href="https://stac.overturemaps.org/2026-11-18.0/buildings/building/collection.json"
        >© Overture Maps Foundation</a
      >
      ·
      <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>
      ·
      <a href="https://doi.org/10.5281/zenodo.8174931">{{
        words(
          '东亚建筑轮廓（Qian Shi 等，2023）',
          'East Asian building footprints (Qian Shi et al., 2023)',
        )
      }}</a>
      ·
      <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
    </li>
    <li>
      © OpenStreetMap contributors ·
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener"
        >ODbL</a
      >
      ·
      <a href="/media/cqupt-campus/campus.geojson" download>GeoJSON</a>
    </li>
    <li>
      <a
        href="https://doi.org/10.14459/2025mp1782307"
        target="_blank"
        rel="noopener"
        >GlobalBuildingAtlas</a
      >, Zhu et al. (2025) ·
      <a
        href="https://creativecommons.org/licenses/by-nc/4.0/"
        target="_blank"
        rel="noopener"
        >CC BY-NC 4.0</a
      >
      ·
      <a href="/media/cqupt-campus/atlas.geojson" download>GeoJSON</a>
    </li>
    <li>
      <a
        href="https://registry.opendata.aws/terrain-tiles/"
        target="_blank"
        rel="noopener"
        >Mapzen Terrain Tiles</a
      >
      · USGS SRTM
      <p>
        {{
          words(
            '运动场周边车道和人行道的坡度按道路中心线和地形高程估算。',
            'Street and footway grades around the sports grounds are estimated from mapped road centrelines and terrain elevations.',
          )
        }}
      </p>
    </li>
    <li>
      <a
        href="https://doi.org/10.5281/zenodo.7254221"
        target="_blank"
        rel="noopener"
        >© ESA WorldCover project 2021</a
      >
      · Contains modified Copernicus Sentinel data (2021) processed by ESA
      WorldCover consortium ·
      <a
        href="https://creativecommons.org/licenses/by/4.0/"
        target="_blank"
        rel="noopener"
        >CC BY 4.0</a
      >
    </li>
  </ul>
</template>
