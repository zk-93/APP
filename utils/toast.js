/**
 * 统一提示工具
 * 白底绿字、带图标、2秒消失的轻提示风格
 */

/**
 * 显示轻提示（白底、图标、2秒消失）
 * @param {string} title - 提示内容
 * @param {string} type - 类型：'success' | 'error' | 'warning' | 'info'
 * @param {number} duration - 显示时长（毫秒），默认2000
 */
export function showToast(title, type = 'info', duration = 2000) {
  // 根据类型确定图标
  const iconMap = {
    'success': 'success',
    'error': 'error',
    'warning': 'none',
    'info': 'none'
  }
  
  // 使用 uni.showToast 实现轻提示
  uni.showToast({
    title: title,
    icon: iconMap[type] || 'none',
    duration: duration,
    mask: false
  })
}

/**
 * 显示成功提示（白底、绿色勾图标、2秒消失）
 * @param {string} title - 提示内容
 */
export function showSuccess(title) {
  uni.showToast({
    title: title,
    icon: 'success',
    duration: 2000,
    mask: false
  })
}

/**
 * 显示错误提示（白底、红色叉图标、2秒消失）
 * @param {string} title - 提示内容
 */
export function showError(title) {
  uni.showToast({
    title: title,
    icon: 'error',
    duration: 2000,
    mask: false
  })
}

/**
 * 显示警告提示（白底、2秒消失）
 * @param {string} title - 提示内容
 */
export function showWarning(title) {
  uni.showToast({
    title: title,
    icon: 'none',
    duration: 2000,
    mask: false
  })
}

/**
 * 显示信息提示（白底、2秒消失）
 * @param {string} title - 提示内容
 */
export function showInfo(title) {
  uni.showToast({
    title: title,
    icon: 'none',
    duration: 2000,
    mask: false
  })
}

/**
 * 显示加载提示
 * @param {string} title - 提示内容
 */
export function showLoading(title = '加载中...') {
  uni.showLoading({
    title: title,
    mask: true
  })
}

/**
 * 隐藏加载提示
 */
export function hideLoading() {
  uni.hideLoading()
}

/**
 * 显示确认弹窗（用于需要用户确认的场景）
 * @param {string} title - 标题
 * @param {string} content - 内容
 * @param {Function} onConfirm - 确认回调
 * @param {Function} onCancel - 取消回调
 */
export function showConfirm(title, content, onConfirm, onCancel) {
  uni.showModal({
    title: title,
    content: content,
    confirmColor: '#52c41a',
    cancelColor: '#666666',
    success: (res) => {
      if (res.confirm && onConfirm) {
        onConfirm()
      } else if (res.cancel && onCancel) {
        onCancel()
      }
    }
  })
}

/**
 * 显示操作菜单
 * @param {Array<string>} items - 选项列表
 * @param {Function} onSelect - 选择回调，参数为选中索引
 */
export function showActionSheet(items, onSelect) {
  uni.showActionSheet({
    itemList: items,
    success: (res) => {
      if (onSelect) {
        onSelect(res.tapIndex)
      }
    }
  })
}

/**
 * Vue 插件安装方法
 * 将 $toast 方法挂载到 Vue 实例
 */
export function install(Vue) {
  Vue.prototype.$toast = showToast
  Vue.prototype.$success = showSuccess
  Vue.prototype.$error = showError
  Vue.prototype.$warning = showWarning
  Vue.prototype.$info = showInfo
  Vue.prototype.$loading = showLoading
  Vue.prototype.$hideLoading = hideLoading
  Vue.prototype.$confirm = showConfirm
}

export default {
  install,
  showToast,
  showSuccess,
  showError,
  showWarning,
  showInfo,
  showLoading,
  hideLoading,
  showConfirm,
  showActionSheet
}