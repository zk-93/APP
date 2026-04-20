/**
 * 本地存储工具模块 - uni-app 版本
 * 封装 uni-app 的本地存储 API，提供统一的接口
 */

/**
 * 获取台区数据
 * @returns {Array} 台区列表数据
 */
export function getAreaData() {
  try {
    const data = uni.getStorageSync('areaData')
    return data || []
  } catch (error) {
    console.error('获取台区数据失败:', error)
    return []
  }
}

/**
 * 保存台区数据
 * @param {Array} areaList - 台区列表数据
 */
export function saveAreaData(areaList) {
  try {
    uni.setStorageSync('areaData', areaList)
  } catch (error) {
    console.error('保存台区数据失败:', error)
    uni.showToast({
      title: '数据保存失败',
      icon: 'none',
      duration: 2000
    })
  }
}

/**
 * 移除台区数据
 */
export function removeAreaData() {
  try {
    uni.removeStorageSync('areaData')
  } catch (error) {
    console.error('移除台区数据失败:', error)
  }
}

/**
 * 清空所有本地存储数据
 */
export function clearAllStorage() {
  try {
    uni.clearStorageSync()
  } catch (error) {
    console.error('清空本地存储失败:', error)
    uni.showToast({
      title: '清空数据失败',
      icon: 'none',
      duration: 2000
    })
  }
}

/**
 * 获取指定键的数据
 * @param {string} key - 存储键名
 * @param {*} defaultValue - 默认值
 * @returns {*} 存储的数据或默认值
 */
export function getStorageData(key, defaultValue = null) {
  try {
    const data = uni.getStorageSync(key)
    return data !== undefined ? data : defaultValue
  } catch (error) {
    console.error(`获取存储数据失败 [${key}]:`, error)
    return defaultValue
  }
}

/**
 * 保存数据到指定键
 * @param {string} key - 存储键名
 * @param {*} data - 要存储的数据
 */
export function setStorageData(key, data) {
  try {
    uni.setStorageSync(key, data)
  } catch (error) {
    console.error(`保存存储数据失败 [${key}]:`, error)
    uni.showToast({
      title: '数据保存失败',
      icon: 'none',
      duration: 2000
    })
  }
}

/**
 * 移除指定键的数据
 * @param {string} key - 存储键名
 */
export function removeStorageData(key) {
  try {
    uni.removeStorageSync(key)
  } catch (error) {
    console.error(`移除存储数据失败 [${key}]:`, error)
  }
}

/**
 * 获取逆变器型号数据（持久化）
 * @returns {Object} 逆变器数据 { model, power, brand, status, timestamp }
 */
export function getInverterData() {
  try {
    const data = uni.getStorageSync('INVERTER_DATA')
    return data ? JSON.parse(data) : null
  } catch (error) {
    console.error('获取逆变器数据失败:', error)
    return null
  }
}

/**
 * 保存逆变器型号数据（持久化）
 * @param {Object} data - 逆变器数据 { model, power, brand, status }
 */
export function setInverterData(data) {
  try {
    const saveData = {
      ...data,
      timestamp: Date.now()
    }
    uni.setStorageSync('INVERTER_DATA', JSON.stringify(saveData))
    console.log('逆变器数据已保存:', saveData)
  } catch (error) {
    console.error('保存逆变器数据失败:', error)
  }
}

/**
 * 清除逆变器型号数据
 */
export function clearInverterData() {
  try {
    uni.removeStorageSync('INVERTER_DATA')
    console.log('逆变器数据已清除')
  } catch (error) {
    console.error('清除逆变器数据失败:', error)
  }
}

// 默认导出所有方法
export default {
  getAreaData,
  saveAreaData,
  removeAreaData,
  clearAllStorage,
  getStorageData,
  setStorageData,
  removeStorageData,
  getInverterData,
  setInverterData,
  clearInverterData
}