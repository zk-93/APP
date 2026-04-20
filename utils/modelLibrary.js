/**
 * 型号库比对工具
 * 用于型号识别功能，比对型号库并返回结果
 */

/**
 * 型号库数据结构示例（后续可替换为Excel文件读取）
 * 格式：{ 型号: { brand: 品牌, power: 功率, supported: 是否支持 } }
 */
const MODEL_LIBRARY = {
  // 华为型号
  'SUN2000-5KTL-M1': { brand: '华为', power: '5kW', supported: true },
  'SUN2000-10KTL-M1': { brand: '华为', power: '10kW', supported: true },
  'SUN2000-15KTL-M1': { brand: '华为', power: '15kW', supported: true },
  'SUN2000-20KTL-M1': { brand: '华为', power: '20kW', supported: true },
  'SUN2000-30KTL-M1': { brand: '华为', power: '30kW', supported: true },
  'SUN2000-36KTL': { brand: '华为', power: '36kW', supported: true },
  'SUN2000-40KTL': { brand: '华为', power: '40kW', supported: true },
  'SUN2000-50KTL': { brand: '华为', power: '50kW', supported: true },
  'SUN2000-60KTL': { brand: '华为', power: '60kW', supported: true },
  'SUN2000-100KTL': { brand: '华为', power: '100kW', supported: true },
  
  // 阳光电源型号
  'SG5KTL-M': { brand: '阳光电源', power: '5kW', supported: true },
  'SG10KTL-M': { brand: '阳光电源', power: '10kW', supported: true },
  'SG15KTL-M': { brand: '阳光电源', power: '15kW', supported: true },
  'SG20KTL-M': { brand: '阳光电源', power: '20kW', supported: true },
  'SG30KTL-M': { brand: '阳光电源', power: '30kW', supported: true },
  'SG40KTL-M': { brand: '阳光电源', power: '40kW', supported: true },
  'SG50KTL-M': { brand: '阳光电源', power: '50kW', supported: true },
  'SG60KTL-M': { brand: '阳光电源', power: '60kW', supported: true },
  'SG100KTL': { brand: '阳光电源', power: '100kW', supported: true },
  'SG250KTL': { brand: '阳光电源', power: '250kW', supported: true },
  
  // 锦浪科技型号
  'GCI-5K': { brand: '锦浪科技', power: '5kW', supported: true },
  'GCI-10K': { brand: '锦浪科技', power: '10kW', supported: true },
  'GCI-15K': { brand: '锦浪科技', power: '15kW', supported: true },
  'GCI-20K': { brand: '锦浪科技', power: '20kW', supported: true },
  'GCI-30K': { brand: '锦浪科技', power: '30kW', supported: true },
  'GCI-50K': { brand: '锦浪科技', power: '50kW', supported: true },
  'GCI-100K': { brand: '锦浪科技', power: '100kW', supported: true },
  
  // 固德威型号
  'GW5K-ET': { brand: '固德威', power: '5kW', supported: true },
  'GW10K-ET': { brand: '固德威', power: '10kW', supported: true },
  'GW15K-ET': { brand: '固德威', power: '15kW', supported: true },
  'GW20K-ET': { brand: '固德威', power: '20kW', supported: true },
  'GW30K-ET': { brand: '固德威', power: '30kW', supported: true },
  'GW50K-ET': { brand: '固德威', power: '50kW', supported: true },
  'GW100K-ET': { brand: '固德威', power: '100kW', supported: true },
  
  // 上能电气型号
  'SP5KTL': { brand: '上能电气', power: '5kW', supported: true },
  'SP10KTL': { brand: '上能电气', power: '10kW', supported: true },
  'SP20KTL': { brand: '上能电气', power: '20kW', supported: true },
  'SP30KTL': { brand: '上能电气', power: '30kW', supported: true },
  'SP50KTL': { brand: '上能电气', power: '50kW', supported: true },
  'SP100KTL': { brand: '上能电气', power: '100kW', supported: true },
  
  // 不支持的型号示例
  'A': { brand: '测试品牌', power: '10kW', supported: false },
  'INVALID-MODEL': { brand: '无效品牌', power: '0kW', supported: false }
}

/**
 * 比对型号库
 * @param {string} model - 待识别的型号
 * @returns {Object} 比对结果
 *   - status: 'matched' | 'not_supported' | 'not_found'
 *   - brand: 品牌（仅当status为matched时有效）
 *   - power: 功率（仅当status为matched时有效）
 *   - message: 提示消息
 */
export function checkModel(model) {
  if (!model || !model.trim()) {
    return {
      status: 'invalid',
      brand: '',
      power: '',
      message: '请输入型号'
    }
  }
  
  const trimmedModel = model.trim().toUpperCase()
  
  // 在型号库中查找
  const modelInfo = MODEL_LIBRARY[trimmedModel]
  
  if (!modelInfo) {
    // 库中不存在该型号
    return {
      status: 'not_found',
      brand: '',
      power: '',
      message: '库中不存在该型号，请进行实际安装测试或联系技术支持'
    }
  }
  
  if (modelInfo.supported) {
    // 型号适配
    return {
      status: 'matched',
      brand: modelInfo.brand,
      power: modelInfo.power,
      message: `型号适配，型号为：${modelInfo.brand}`
    }
  } else {
    // 型号不适配
    return {
      status: 'not_supported',
      brand: modelInfo.brand,
      power: modelInfo.power,
      message: '型号不适配，无法安装'
    }
  }
}

/**
 * 获取型号库列表（用于调试或展示）
 * @returns {Array} 型号库列表
 */
export function getModelLibrary() {
  return Object.entries(MODEL_LIBRARY).map(([model, info]) => ({
    model,
    ...info
  }))
}

/**
 * 从Excel文件加载型号库（预留接口）
 * @param {string} filePath - Excel文件路径
 * @returns {Promise<Object>} 型号库对象
 * 
 * Excel文件格式要求：
 * | 型号 | 品牌 | 功率 | 是否支持 |
 * |------|------|------|----------|
 * | SUN2000-10KTL-M1 | 华为 | 10kW | 是 |
 * 
 * 后续实现示例：
 * export async function loadModelLibraryFromExcel(filePath) {
 *   const ExcelJS = require('exceljs')
 *   const workbook = new ExcelJS.Workbook()
 *   await workbook.xlsx.readFile(filePath)
 *   const worksheet = workbook.getWorksheet(1)
 *   
 *   const library = {}
 *   worksheet.eachRow((row, rowNumber) => {
 *     if (rowNumber === 1) return // 跳过表头
 *     const model = row.getCell(1).value
 *     const brand = row.getCell(2).value
 *     const power = row.getCell(3).value
 *     const supported = row.getCell(4).value === '是'
 *     library[model.toUpperCase()] = { brand, power, supported }
 *   })
 *   
 *   return library
 * }
 */
export async function loadModelLibraryFromExcel(filePath) {
  // TODO: 后续实现Excel文件读取
  console.log('预留接口：从Excel加载型号库', filePath)
  return MODEL_LIBRARY
}

export default {
  checkModel,
  getModelLibrary,
  loadModelLibraryFromExcel
}