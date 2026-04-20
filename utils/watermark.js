/**
 * 图片水印处理工具
 * 为图片添加水印功能
 */

/**
 * 为图片添加4行文字水印
 * @param {string} imagePath - 原始图片路径
 * @param {Object} watermarkData - 水印数据
 * @param {string} watermarkData.time - 时间
 * @param {string} watermarkData.address - 定位地址
 * @param {string} watermarkData.coordinates - 经纬度
 * @param {string} watermarkData.userName - 用户姓名
 * @returns {Promise<string>} - 添加水印后的图片路径
 */
export function addWatermark(imagePath, watermarkData) {
  return new Promise((resolve, reject) => {
    // 获取图片信息
    uni.getImageInfo({
      src: imagePath,
      success: (imageInfo) => {
        // 创建 canvas 上下文
        const ctx = uni.createCanvasContext('watermarkCanvas')
        
        // 设置 canvas 尺寸
        const canvasWidth = imageInfo.width
        const canvasHeight = imageInfo.height
        
        // 绘制原始图片
        ctx.drawImage(imagePath, 0, 0, canvasWidth, canvasHeight)
        
        // 设置水印样式
        const fontSize = Math.min(24, Math.floor(canvasWidth / 30)) // 根据图片宽度调整字体大小
        ctx.setFontSize(fontSize)
        ctx.setFillStyle('rgba(255, 255, 255, 0.9)')
        ctx.setTextAlign('left')
        ctx.setTextBaseline('bottom')
        
        // 水印内容
        const lines = [
          `时间: ${watermarkData.time}`,
          `地址: ${watermarkData.address}`,
          `经纬度: ${watermarkData.coordinates}`,
          `用户: ${watermarkData.userName}`
        ]
        
        // 计算最大文本宽度
        let maxWidth = 0
        lines.forEach(line => {
          const width = ctx.measureText(line).width
          maxWidth = Math.max(maxWidth, width)
        })
        
        // 水印位置和尺寸
        const padding = 20
        const lineHeight = fontSize + 8
        const rectX = padding
        const rectY = canvasHeight - (lines.length * lineHeight + padding * 2)
        const rectWidth = maxWidth + padding * 2
        const rectHeight = lines.length * lineHeight + padding * 2
        
        // 绘制半透明背景
        ctx.setFillStyle('rgba(0, 0, 0, 0.6)')
        ctx.fillRect(rectX, rectY, rectWidth, rectHeight)
        
        // 绘制文字
        ctx.setFillStyle('rgba(255, 255, 255, 0.95)')
        lines.forEach((line, index) => {
          const y = rectY + padding + (index + 1) * lineHeight
          ctx.fillText(line, rectX + padding, y)
        })
        
        // 绘制到 canvas
        ctx.draw(false, () => {
          // 将 canvas 转换为图片
          uni.canvasToTempFilePath({
            canvasId: 'watermarkCanvas',
            success: (res) => {
              resolve(res.tempFilePath)
            },
            fail: (error) => {
              console.error('水印处理失败:', error)
              resolve(imagePath) // 如果水印处理失败，返回原图
            }
          })
        })
      },
      fail: (error) => {
        console.error('获取图片信息失败:', error)
        resolve(imagePath) // 如果获取图片信息失败，返回原图
      }
    })
  })
}

/**
 * 创建水印 canvas 元素（用于页面中）
 */
export function createWatermarkCanvas() {
  // 在页面中创建隐藏的 canvas 元素
  const canvasId = 'watermarkCanvas'
  
  // 检查是否已存在
  if (!uni.createSelectorQuery) {
    return canvasId
  }
  
  uni.createSelectorQuery().select('#' + canvasId).boundingClientRect((rect) => {
    if (!rect) {
      // 如果不存在，创建 canvas
      console.log('创建水印 canvas')
    }
  }).exec()
  
  return canvasId
}

/**
 * 压缩图片用于Excel导出
 * 避免一次性加载原图导致内存爆炸，导出前统一压缩至 800px 宽，高 ≤600px
 * @param {string} imagePath - 原始图片路径
 * @param {Object} options - 压缩选项
 * @param {number} options.maxWidth - 最大宽度，默认800
 * @param {number} options.maxHeight - 最大高度，默认600
 * @param {number} options.quality - 压缩质量，默认0.8
 * @returns {Promise<string>} - 压缩后的图片路径
 */
export function compressForExcel(imagePath, options = {}) {
  return new Promise((resolve, reject) => {
    const maxWidth = options.maxWidth || 800
    const maxHeight = options.maxHeight || 600
    const quality = options.quality || 0.8
    
    // #ifdef APP-PLUS
    // 使用 plus.nativeObj.Image 压缩图片
    plus.nativeObj.Image.getFileInfo(imagePath, (info) => {
      if (!info || !info.width || !info.height) {
        console.error('获取图片信息失败:', info)
        resolve(imagePath) // 失败时返回原图
        return
      }
      
      // 计算压缩后的尺寸（等比缩放）
      let targetWidth = info.width
      let targetHeight = info.height
      
      if (targetWidth > maxWidth) {
        targetHeight = Math.floor(targetHeight * (maxWidth / targetWidth))
        targetWidth = maxWidth
      }
      
      if (targetHeight > maxHeight) {
        targetWidth = Math.floor(targetWidth * (maxHeight / targetHeight))
        targetHeight = maxHeight
      }
      
      // 使用 plus.zip.compressImage 压缩
      plus.zip.compressImage({
        src: imagePath,
        dst: `_doc/cache/excel_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`,
        quality: Math.floor(quality * 100),
        width: `${targetWidth}px`,
        height: `${targetHeight}px`,
        overwrite: true
      }, (result) => {
        resolve(result.target)
      }, (error) => {
        console.error('图片压缩失败:', error)
        resolve(imagePath) // 失败时返回原图
      })
    }, (error) => {
      console.error('获取图片信息失败:', error)
      resolve(imagePath) // 失败时返回原图
    })
    // #endif
    
    // #ifndef APP-PLUS
    // 非APP环境，使用 uni.compressImage
    uni.getImageInfo({
      src: imagePath,
      success: (info) => {
        // 计算压缩后的尺寸
        let targetWidth = info.width
        let targetHeight = info.height
        
        if (targetWidth > maxWidth) {
          targetHeight = Math.floor(targetHeight * (maxWidth / targetWidth))
          targetWidth = maxWidth
        }
        
        if (targetHeight > maxHeight) {
          targetWidth = Math.floor(targetWidth * (maxHeight / targetHeight))
          targetHeight = maxHeight
        }
        
        uni.compressImage({
          src: imagePath,
          quality: Math.floor(quality * 100),
          success: (res) => {
            resolve(res.tempFilePath)
          },
          fail: (error) => {
            console.error('图片压缩失败:', error)
            resolve(imagePath)
          }
        })
      },
      fail: (error) => {
        console.error('获取图片信息失败:', error)
        resolve(imagePath)
      }
    })
    // #endif
  })
}

/**
 * 批量压缩图片用于Excel导出
 * @param {Array<string>} imagePaths - 图片路径数组
 * @param {Object} options - 压缩选项
 * @returns {Promise<Array<string>>} - 压缩后的图片路径数组
 */
export async function batchCompressForExcel(imagePaths, options = {}) {
  if (!imagePaths || !Array.isArray(imagePaths)) {
    return []
  }
  
  const compressedPaths = []
  
  for (const imagePath of imagePaths) {
    if (!imagePath) {
      compressedPaths.push('')
      continue
    }
    
    try {
      const compressedPath = await compressForExcel(imagePath, options)
      compressedPaths.push(compressedPath)
    } catch (error) {
      console.error('压缩图片失败:', imagePath, error)
      compressedPaths.push(imagePath) // 失败时使用原图
    }
  }
  
  return compressedPaths
}

/**
 * 清理Excel导出产生的临时缓存图片
 * @returns {Promise<void>}
 */
export function clearExcelCache() {
  return new Promise((resolve, reject) => {
    // #ifdef APP-PLUS
    plus.io.resolveLocalFileSystemURL('_doc/cache/', (entry) => {
      if (!entry.isDirectory) {
        resolve()
        return
      }
      
      const reader = entry.createReader()
      reader.readEntries((entries) => {
        let deleteCount = 0
        const excelCacheFiles = entries.filter(e => 
          e.isFile && e.name.startsWith('excel_') && e.name.endsWith('.jpg')
        )
        
        if (excelCacheFiles.length === 0) {
          resolve()
          return
        }
        
        excelCacheFiles.forEach(file => {
          file.remove(() => {
            deleteCount++
            if (deleteCount === excelCacheFiles.length) {
              console.log(`清理了 ${deleteCount} 个Excel缓存图片`)
              resolve()
            }
          }, (error) => {
            console.error('删除缓存文件失败:', file.name, error)
            deleteCount++
            if (deleteCount === excelCacheFiles.length) {
              resolve()
            }
          })
        })
      }, (error) => {
        console.error('读取缓存目录失败:', error)
        resolve()
      })
    }, (error) => {
      console.error('解析缓存目录失败:', error)
      resolve()
    })
    // #endif
    
    // #ifndef APP-PLUS
    resolve()
    // #endif
  })
}

export default {
  addWatermark,
  createWatermarkCanvas,
  compressForExcel,
  batchCompressForExcel,
  clearExcelCache
}