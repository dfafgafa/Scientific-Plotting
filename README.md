# Scientific Plotting

**科研绘图 · 离线运行 · 中文 / English**

导入光谱或其他数值表格，选择拟合区间，调整图形并导出。软件在浏览器中处理数据。内置示例使用模拟数据。

**[下载离线版](./Scientific-Plotting.zip?raw=true)**　|　[源代码入口](./index.html)　|　[Quick start in English](#quick-start-in-english)

解压后用 Edge 打开 `index.html`，即可使用。也可以只下载这个 HTML 文件，无需安装 Python 或 Origin。

![Scientific Plotting 的光谱编辑器，使用三条模拟光谱](./preview.png)

## 界面语言和英文图注

点击顶部的「中文」或「English」即可切换界面。浏览器允许本地存储时，会记住上次选择。切换语言保留当前数据、图形样式、拟合范围和撤销记录。

两种界面共用同一张英文图。常见中文表头可转换为英文，例如「时间（毫秒）」显示为 Time (ms)。未识别的名称使用 Sample 1 等临时标签，导出前请在左侧「图内英文」中核对或修改。原表头和数值保留在项目中。界面切换不会翻译原始表格、文件名或任意科研术语。

## 第一次绘图

1. 点击「导入或粘贴数据」，载入 CSV、Excel 或仪器导出文件。先用内置示例也可以。
2. 核对识别出的 X 和 Y 列。要比较多个样品，点击「3D 瀑布图」。要分析衰减，点击「自动拟合」并框选峰后数据。
3. 用「导出图片」保存 SVG、PNG 或 TIFF。按 Ctrl+S 可保存含数据的项目，下次打开后继续编辑。

## Quick start in English

[Download the offline package](./Scientific-Plotting.zip?raw=true), unzip it and open `index.html` in Microsoft Edge. Choose **English** or **中文** in the top bar to switch languages. The browser remembers the setting when local storage is available. The plotting tool runs locally in a single HTML file. You can use the simulated spectra immediately.

Plots keep English labels in either language. Common Chinese headers have built-in translations. Check any temporary labels such as Sample 1 in **Figure labels** before exporting. Editing labels leaves the original table unchanged.

| Control | Action |
| --- | --- |
| Import or paste data | Import a spreadsheet, spectra or pasted measurements. Review the selected columns. |
| Curve fit | Select an interval for linear, single-exponential or double-exponential fitting. Inspect the residuals and parameter table. |
| 3D waterfall | Compare spectra with a common intensity scale. Drag the background to change the view. |
| Export figure | Save SVG, PNG or TIFF. Print to PDF from the browser. |
| Save project | Save an editable project. It contains the imported data. |

To rebuild the standalone HTML and ZIP after editing the JavaScript, CSS or layout, run `python build.py` with Python 3. The build uses only the Python standard library.


## 字体
默认采用 Times New Roman，包括坐标轴、图例、拟合方程、统计表和三维图。ACS 与 RSC 模板沿用默认字体。Nature 主刊模板采用 Arial 满足无衬线要求。切换曲线样式和套用拟合表样式时遵循当前期刊设置。手动改字和已保存项目保留原有选择。中文及缺少的字符由系统字体补齐。

## 自动拟合

按「实测线 + 虚线拟合 + 参数表」即可同时显示实测线、拟合线、图例和可移动的统计表。参数旁的 ± 为等权最小二乘估计的局部标准误差，按雅可比矩阵和残差方差计算。Reduced Chi-Sqr 表示 SSE/(n−p)，其中 p 是参数个数。调整后 R² 为 1−(1−R²)(n−1)/(n−p)。切换拟合区间后重新计算。若模型难以区分各分量，标准误差可能不可靠。

## 坐标轴自动范围

坐标轴上下限留空时根据显示的数据计算，波数光谱默认从高到低排列。手动限定 X 后，自动 Y 范围会根据该窗口内的数据及误差棒更新。点击「X、Y 轴同时适应数据」可恢复全图，保留反向和对数设置。

## 区间与结果

选择一条曲线，点击「自动拟合」。选用线性、单指数寿命或双指数寿命。可输入 X 起点和终点，或者点击「框选范围」后在画布上横向拖动。按 Esc 取消选区。点「全区间」使用该系列全部有效点，点「峰后」按最大 Y 对应的 X 自动取起点。出现多个峰或噪声尖峰时，请手动核对选区。坐标轴显示范围和用于拟合的区间可以分别设置。

- 线性拟合为 y = kx + b。双指数衰减为 I(t) = C + A₁ exp(−t/τ₁) + A₂ exp(−t/τ₂)。单指数保留第一项和常数背景。τ 按从小到大排序，与时间轴同单位。在远离零点的时间窗口，方程会显式显示时间平移量。
- 原始 Y 尺度等权最小二乘，衰减模型使用正振幅和正时间常数。未校正仪器响应，未使用误差棒加权。R² = 1 − SSE/SST，RMSE = √(SSE/n)。残差是测量值减去拟合值。双指数可能有多个近似解，请结合残差、分量大小和物理背景判断。
- 拖动公式可改变位置，能单独开关方程和 R²。每图保留一组拟合，可另存项目或导出参考参数和逐点残差 CSV。SVG、PNG、TIFF 和打印可带上图中拟合结果。Origin 脚本导出数据系列，不传递拟合对象或三维样式。

模型可对照 [Origin 双指数定义](https://docs.originlab.com/origin-help/expdec2-fitfunc/) 和 [R² 定义](https://docs.originlab.com/origin-help/details_of_r_square/)。

## 三维瀑布图

点击「3D 瀑布图」，横轴为 X，纵轴共用 Y 标尺，纵深排列各个样品。默认按峰高由低到高，可改按数据系列排列并反转。图形采用斜投影，拖动画布空白处调视角。可调层距、填色、透明度和网格。右侧的样品名称来自各系列图例。自定义颜色后会切换到曲线配色。点击「返回二维曲线」可重新查看误差棒和拟合。三维展示适合共用 X 的连续光谱，按输入行连接，建议先检查 X 顺序。

## 识别仪器文件
打开“导入或粘贴数据”，勾选自动识别。双行光谱表按波长与 Abs、%R、%T 配对，比对每个 X 值后才合并。不同网格或量纲分区选择。自动识别优先选中数量最多的编号组。查看提示中的行号和原始列范围，必要时更改曲线。普通表格含缺值时可关闭自动识别，保留原始表格映射。软件不会推断样品化学身份、浓度、饱和阈值或基线校正。
支持常见的 PE 红外 ASC、两列 DPT、XRD 文本及 XYE、荧光扫描 TXT。XYE 默认只画前两列。横排浓度、强度、比值需包含零浓度且比值核验通过。普通 XLSX 仅读首个工作表。不要把不同批次仅因名称相似而合并。
## 从数据到图片

1. 点击「导入或粘贴数据」。支持有表头的数字矩阵、无表头的矩阵、CSV、TSV，以及普通 XLSX 的第一张工作表。XLSX 只读取已有值，公式需要先在 Excel 中算好。合并单元格、跨行文本、日期、加密表格等建议先整理成数值列。
2. 选择一列 X 以及 1–24 列 Y。已计算好的 SD 或 SE 可单独指定为对应曲线的 ± 误差列。最多 2 万行、80 列、45 万个单元格。按输入顺序连线，缺失值或对数轴上的非正数会断线。示例不会自动写入你的原文件。
3. 在「期刊规格与检查」里选择期刊与栏宽。输入排版宽度可检查缩放后的设置，应用按钮采用选中的标准预设。应用前可先保存项目，应用后可撤销。
4. 点曲线调颜色、粗细、虚线、标记和误差棒。点刻度调整坐标轴上下限、主次刻度、反向或对数坐标。留空恢复自动计算。双击轴标题改文字。拖动文字或图例，点「标注」再点画布添加文字。
5. 「文字」可调整字体和各部分字号。字号和线宽均用 pt，画幅用 mm。预览缩放不改变输出。不要仅凭屏幕大小判断最终字号。
6. Ctrl+S 保存 .cn.json 项目。保存的项目含原始数值，请妥善保管。编辑器不会自动恢复未保存的页面，关闭页面前请先保存。
7. 导出 SVG 用于矢量编辑，导出 PNG 或白底无压缩 TIFF 用于位图。PDF 走浏览器打印，请在打印预览确认纸张、缩放比例和页边距，关闭页眉页脚。投稿前检查期刊要求、字体、图注和成品尺寸。

## 转到 Origin 继续修改

先保存现有工程。点击 Origin，复制生成的 LabTalk 脚本，在 Origin 的 Window → Script Window 新空白区域中粘贴，选中这次粘贴的全部命令，按 Enter。脚本会在当前工程中新建工作簿和图形。也可保存 .ogs 或导出 TSV。不要在脚本窗口运行不可信的脚本。

用 Origin 2019b 测试了内置光谱示例，生成三条可编辑曲线。脚本选用第一条可见曲线的类型，处理常用线性坐标、配色与字号。布局、误差棒、文字标注、特殊字符、线型、混合图型、字体替代、反向和对数刻度请在 Origin 内复查或另调。TSV 含已指定的误差数据。

## 期刊规范

以实际排版后整图尺寸为准。组合图应按子图在版面内的真实宽度检查。预设的高度、轴线和字号是软件提供的起始值，可手动调整。内置检查覆盖部分尺寸、字体和线条，录用和出版以目标期刊最新说明为准。

- [Nature 终稿](https://www.nature.com/nature/for-authors/final-submission) 和 [Nature 制图指南](https://research-figure-guide.nature.com/figures/building-and-exporting-figure-panels/)
- [JACS 附录 2](https://researcher-resources.acs.org/publish/author_guidelines?coden=jacsat) 和 [Analytical Chemistry 附录 2](https://researcher-resources.acs.org/publish/author_guidelines?coden=ancham)
- [Chemical Science](https://www.rsc.org/publishing/publish-with-us/publish-a-journal-article/chemical-science)

