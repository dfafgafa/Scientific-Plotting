# Scientific Plotting

[简体中文](./README.zh-CN.md)

Scientific Plotting is an offline browser app for turning spectra and tabular measurements into editable figures. It supports English and Simplified Chinese interfaces and keeps figure labels in English. Data is processed on your device. The built-in examples use simulated measurements.

**[Download the offline package](./Scientific-Plotting.zip?raw=true)**

![Scientific Plotting editor showing three simulated absorption spectra](./preview.png)

## Quick start

1. Download and unzip the offline package. Open `index.html` in Microsoft Edge. The app needs no server, Python installation, or Origin installation.
2. Choose **English** in the top bar. Select **Examples** to try the app, or use **Import or paste data** to load your measurements.
3. Verify the X and Y columns and assign an optional error column to each series. Click the curve, axis, or text you want to edit.
4. Select **Export figure** to save SVG, PNG, or TIFF. Use your browser’s print dialog for PDF. Use **Save project** to keep an editable `.cn.json` file that includes the imported data.

## Import and edit data

- Import pasted tables, CSV, TSV, TXT, XLSX, ASC, DPT, XYE, XY, and text DAT files. For XLSX, choose a worksheet by name. The app reads stored cell values. Binary DAT files require a text export from the instrument software.
- Preview the first rows with their line numbers before mapping X and Y. Choose tab, comma, semicolon, or whitespace as the delimiter, and enter the starting line. If that line contains column names, keep **First row has headers** checked. These manual settings take precedence over instrument detection.
- Automatic instrument detection can identify common spectral column pairs and group series with matching X grids. Review detected regions, units, and column assignments before plotting.
- Adjust axis limits, tick spacing, line width, markers, error bars, and figure dimensions. Automatic Y limits follow the visible X range. Recognized wavenumber axes default to a descending scale.
- Common Chinese column headers have built-in English translations. Review any placeholder labels such as **Sample 1** in **Figure labels** before exporting. The original values and headers remain in the project.

## Curve fitting and 3D plots

**Curve fit** supports linear, single-exponential, and double-exponential models. Enter X bounds or drag to select the fit interval. Display the equation, R², and parameter table on the figure, or export parameters and residuals as CSV.

Fits use equal-weight least squares on the original Y scale. Exponential models constrain amplitudes and lifetimes to positive values. Instrument response correction and error-bar weighting are unavailable. Review the residuals and the fit interval, especially when two decay components are difficult to distinguish.

**3D waterfall** displays spectra on a common intensity scale. Order curves by peak height or series order, adjust layer spacing, and drag the background to change the view. Use the 2D plot to display fits and error bars.

## Figure formatting and Origin export

Times New Roman is the default figure font. The Nature preset uses Arial. **Journal presets and checks** lets you check selected dimensions, text sizes, and line widths at the intended publication scale. Consult the journal’s author guidelines before submitting.

Use **Origin** to generate a LabTalk script that creates a workbook and an editable plot from the visible series. Export TSV for data and assigned error columns. Fits and 3D styling stay in Scientific Plotting.

## Build from source

Run `python build.py` with Python 3 to rebuild the standalone HTML file and the offline ZIP. The build uses the Python standard library.
