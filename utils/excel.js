/**
 * Excel 导出工具模块（使用ExcelJS库）
 * 提供台区数据导出功能，支持图片嵌入
 * 
 * 核心修复：
 * 1. 统一使用 plus.io.PRIVATE_DOC 作为私有目录
 * 2. 导出完成后调用 exposeToPublic 复制到公共 Download 目录
 * 3. 分享时使用真实的 file:// URI
 */
import ExcelJS from 'exceljs'

/**
 * 表头定义
 */
const EXCEL_HEADERS = [
  { label: '用户编号', key: 'userCode', width: 15 },
  { label: '用户名称', key: 'userName', width: 12 },
  { label: '正面照', key: 'photoFront', width: 20 },
  { label: '铭牌照', key: 'photoNameplate', width: 20 },
  { label: '接口照', key: 'photoInterface', width: 20 },
  { label: '逆变器型号', key: 'inverterModel', width: 18 },
  { label: '品牌名称', key: 'brandName', width: 15 },
  { label: '判定结果', key: 'judgeResult', width: 12 },
  { label: '逆变器数据', key: 'inverterData', width: 20 },
  { label: '安装连接照', key: 'photoInstallConnect', width: 20 },
  { label: '安装全貌照', key: 'photoInstallFull', width: 20 }
]

/**
 * 图片尺寸配置
 */
const IMAGE_CONFIG = {
  width: 100,
  height: 75
}

/**
 * 获取判定结果
 */
function getJudgeResult(user) {
  if (user.flowStatus === 'CANNOT_INSTALL') return '无法安装'
  if (user.flowStatus === 'INSTALLED') return '已安装'
  if (user.flowStatus === 'COLLECTED') return '已收资'
  if (user.brand === '不支持') return '不支持'
  return '未完成'
}

/**
 * 检查照片是否存在
 */
function hasPhoto(photoPath) {
  return photoPath && typeof photoPath === 'string' && photoPath.length > 0
}

/**
 * 将图片文件读取为base64
 * @param {string} imagePath - 图片路径
 * @returns {Promise<string>} base64字符串
 */
async function getImageBase64(imagePath) {
  // #ifdef APP-PLUS
  return new Promise((resolve, reject) => {
    try {
      plus.io.resolveLocalFileSystemURL(imagePath, (entry) => {
        entry.file((fileObj) => {
          const reader = new plus.io.FileReader()
          reader.onloadend = (e) => {
            try {
              const data = e.target.result
              if (typeof data === 'string' && data.startsWith('data:')) {
                const base64 = data.split(',')[1]
                resolve(base64)
              } else {
                resolve(null)
              }
            } catch (err) {
              resolve(null)
            }
          }
          reader.onerror = () => resolve(null)
          reader.readAsDataURL(fileObj)
        }, () => resolve(null))
      }, () => resolve(null))
    } catch (error) {
      resolve(null)
    }
  })
  // #endif
  // #ifndef APP-PLUS
  return Promise.resolve(null)
  // #endif
}

/**
 * 获取图片扩展名
 */
function getImageExtension(imagePath) {
  if (!imagePath) return 'png'
  const ext = imagePath.split('.').pop().toLowerCase()
  if (['jpg', 'jpeg'].includes(ext)) return 'jpeg'
  if (ext === 'gif') return 'gif'
  return 'png'
}

/**
 * 添加图片到工作表
 */
async function addImageToWorksheet(workbook, worksheet, imagePath, row, col) {
  if (!imagePath) return

  try {
    const base64 = await getImageBase64(imagePath)
    if (!base64) return

    const extension = getImageExtension(imagePath)

    // 添加图片到工作簿
    const imageId = workbook.addImage({
      base64: base64,
      extension: extension
    })

    // 将图片嵌入到单元格
    worksheet.addImage(imageId, {
      tl: { col: col - 1, row: row - 1 },
      ext: { width: IMAGE_CONFIG.width, height: IMAGE_CONFIG.height }
    })

    // 设置行高以适应图片
    const worksheetRow = worksheet.getRow(row)
    worksheetRow.height = IMAGE_CONFIG.height * 0.75
  } catch (error) {
    // 图片添加失败，静默处理
  }
}

/**
 * 生成Excel文件（支持图片嵌入）
 * @param {Object} options - 导出选项
 * @param {Array} options.areaList - 台区列表
 * @param {Function} options.onProgress - 进度回调
 * @returns {Promise<Uint8Array>} Excel文件数据
 */
export async function generateExcel(options) {
  const { areaList, onProgress } = options

  // 创建工作簿
  const workbook = new ExcelJS.Workbook()
  workbook.creator = '台区数据管理APP'
  workbook.lastModifiedBy = '台区数据管理APP'
  workbook.created = new Date()
  workbook.modified = new Date()

  // 计算总用户数
  let totalUsers = 0
  areaList.forEach(area => {
    totalUsers += (area.userList || []).length
  })

  let processedUsers = 0
  let writtenRows = 0 // 记录实际写入的行数

  // 遍历台区，每个台区一个Sheet
  for (let i = 0; i < areaList.length; i++) {
    const area = areaList[i]
    const userList = area.userList || []

    // Sheet名称（最多31个字符）
    let sheetName = (area.areaName || '台区' + (i + 1)).replace(/[\\/:*?"<>|]/g, '_').substring(0, 31)

    // 创建工作表
    const worksheet = workbook.addWorksheet(sheetName)

    // 设置列
    worksheet.columns = EXCEL_HEADERS.map(h => ({
      header: h.label,
      key: h.key,
      width: h.width
    }))

    // 设置表头样式
    const headerRow = worksheet.getRow(1)
    headerRow.font = { bold: true }
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' }

    // 填充用户数据
    for (let j = 0; j < userList.length; j++) {
      const user = userList[j]

      // 进度回调
      processedUsers++
      if (onProgress && totalUsers > 0) {
        onProgress({
          current: processedUsers,
          total: totalUsers,
          message: `正在处理：${area.areaName} - ${user.userName || '用户' + (j + 1)}`
        })
      }

      // 添加新行
      const rowIndex = j + 2 // 从第2行开始（第1行是表头）
      const row = worksheet.getRow(rowIndex)

      // 设置文本数据
      row.getCell(1).value = user.userCode || user.id || ''
      row.getCell(2).value = user.userName || ''
      row.getCell(6).value = user.inverterModel?.model || user.model || '未完成'
      row.getCell(7).value = user.brand || user.deviceBrand || '未完成'
      row.getCell(8).value = getJudgeResult(user)
      row.getCell(9).value = user.bluetoothData || user.inverterModel?.power || '未完成'

      console.log(`写入用户数据: ${user.userName}, 行号: ${rowIndex}`)
      writtenRows++

      // 添加图片
      const collectPhotos = user.collectPhotos || []
      const installPhotos = user.installPhotos || []

      if (hasPhoto(collectPhotos[0])) {
        await addImageToWorksheet(workbook, worksheet, collectPhotos[0], rowIndex, 3)
      }
      if (hasPhoto(collectPhotos[1])) {
        await addImageToWorksheet(workbook, worksheet, collectPhotos[1], rowIndex, 4)
      }
      if (hasPhoto(collectPhotos[2])) {
        await addImageToWorksheet(workbook, worksheet, collectPhotos[2], rowIndex, 5)
      }
      if (hasPhoto(installPhotos[0])) {
        await addImageToWorksheet(workbook, worksheet, installPhotos[0], rowIndex, 10)
      }
      if (hasPhoto(installPhotos[1])) {
        await addImageToWorksheet(workbook, worksheet, installPhotos[1], rowIndex, 11)
      }
    }
  }

  // 生成Excel文件 - 使用 Uint8Array 确保兼容性
  const buffer = await workbook.xlsx.writeBuffer()
  
  // 转换为 Uint8Array 以确保在 uni-app 环境中正确传输
  let uint8Array
  if (buffer instanceof Uint8Array) {
    uint8Array = buffer
  } else if (buffer instanceof ArrayBuffer) {
    uint8Array = new Uint8Array(buffer)
  } else if (buffer.buffer instanceof ArrayBuffer) {
    // Node.js Buffer
    uint8Array = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  } else {
    // 其他情况，尝试转换
    uint8Array = new Uint8Array(buffer)
  }
  
  // 关键日志：Excel生成完成
  if (writtenRows === 0) {
    console.warn('警告：未写入任何用户数据')
  }
  console.log(`Excel生成完成，数据大小: ${uint8Array.length} 字节，写入行数: ${writtenRows}`)
  
  return uint8Array
}

/**
 * 生成文件名
 */
export function generateFileName(areaList, builder, date) {
  const dateStr = date || new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const cleanBuilder = (builder || '施工人员').replace(/[\\/:*?"<>|]/g, '_')

  if (areaList.length === 1) {
    const areaName = (areaList[0].areaName || '台区').replace(/[\\/:*?"<>|]/g, '_')
    return `${areaName}（${cleanBuilder}）(${dateStr}).xlsx`
  } else {
    const firstAreaName = (areaList[0].areaName || '台区').replace(/[\\/:*?"<>|]/g, '_')
    return `${firstAreaName}等共${areaList.length}个（${cleanBuilder}）(${dateStr}).xlsx`
  }
}

/**
 * 保存Excel文件到本地（统一使用 PRIVATE_DOC）
 * @param {Uint8Array} data - Excel文件数据
 * @param {string} fileName - 文件名
 * @returns {Promise<string>} 公共目录文件路径（用于分享）
 */
export async function saveExcelToLocal(data, fileName) {
  // 清理文件名
  const cleanFileName = fileName.replace(/[\\/:*?"<>|]/g, '_')

  // #ifdef APP-PLUS
  // 确保数据是 Uint8Array
  let uint8Array
  if (data instanceof Uint8Array) {
    uint8Array = data
  } else if (data instanceof ArrayBuffer) {
    uint8Array = new Uint8Array(data)
  } else if (data.buffer instanceof ArrayBuffer) {
    uint8Array = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  } else {
    uint8Array = new Uint8Array(data)
  }
  
  console.log('saveExcelToLocal - 数据大小:', uint8Array.length, '字节')
  
  // 获取 ArrayBuffer
  const arrayBuffer = uint8Array.buffer.slice(uint8Array.byteOffset, uint8Array.byteOffset + uint8Array.byteLength)

  // 第一步：保存到私有目录
  const privatePath = await saveToPrivateDir(arrayBuffer, cleanFileName)
  console.log('私有目录保存成功:', privatePath)
  
  // 第二步：复制到公共目录并刷新媒体库
  const publicPath = await copyToPublicDir(arrayBuffer, cleanFileName)
  console.log('公共目录保存成功:', publicPath)
  
  // 返回公共目录路径（用于分享）
  return publicPath
  // #endif

  // #ifdef H5
  const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = cleanFileName
  link.click()
  URL.revokeObjectURL(url)
  return cleanFileName
  // #endif

  // #ifdef MP-WEIXIN
  return new Promise((resolve, reject) => {
    const fs = wx.getFileSystemManager()
    const filePath = `${wx.env.USER_DATA_PATH}/${cleanFileName}`
    fs.writeFile({
      filePath: filePath,
      data: data.buffer || data,
      encoding: 'binary',
      success: () => resolve(filePath),
      fail: (error) => reject(new Error(error.errMsg))
    })
  })
  // #endif
}

/**
 * 保存到私有目录（统一使用 PRIVATE_DOC）
 */
function saveToPrivateDir(arrayBuffer, fileName) {
  return new Promise((resolve, reject) => {
    plus.io.requestFileSystem(plus.io.PRIVATE_DOC, (fs) => {
      fs.root.getDirectory('台区数据', { create: true }, (dirEntry) => {
        dirEntry.getFile(fileName, { create: true }, (fileEntry) => {
          fileEntry.createWriter((writer) => {
            writer.onwrite = () => {
              fileEntry.getMetadata((meta) => {
                console.log('私有目录文件保存成功，大小:', meta.size, '字节')
                resolve(fileEntry.fullPath)
              }, () => {
                resolve(fileEntry.fullPath)
              })
            }
            writer.onerror = (err) => {
              console.error('私有目录写入失败:', err)
              reject(new Error('文件写入失败'))
            }
            // 使用 write 方法写入 ArrayBuffer
            writer.write(arrayBuffer)
          }, (err) => {
            reject(new Error('创建写入器失败'))
          })
        }, (err) => {
          reject(new Error('创建文件失败'))
        })
      }, (err) => {
        reject(new Error('创建目录失败'))
      })
    }, (err) => {
      reject(new Error('请求文件系统失败'))
    })
  })
}

/**
 * 复制到公共目录并刷新媒体库
 */
function copyToPublicDir(arrayBuffer, fileName) {
  return new Promise((resolve, reject) => {
    try {
      // Android 平台保存到公共目录
      if (plus.os.name === 'Android') {
        const main = plus.android.runtimeMainActivity()
        const Environment = plus.android.importClass('android.os.Environment')
        const File = plus.android.importClass('java.io.File')
        const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
        const StrictMode = plus.android.importClass('android.os.StrictMode')
        
        // 允许在主线程进行文件操作（Android 9+ 需要）
        const policy = StrictMode.getThreadPolicy()
        StrictMode.setThreadPolicy(StrictMode.ThreadPolicy.Builder().permitAll().build())
        
        try {
          // 获取公共下载目录
          const downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
          const dirFile = new File(downloadsDir, '台区数据')
          
          // 创建目录
          if (!dirFile.exists()) {
            dirFile.mkdirs()
          }
          
          // 创建文件
          const file = new File(dirFile, fileName)
          
          const fos = new FileOutputStream(file)
          
          // 写入数据
          const bytes = new Uint8Array(arrayBuffer)
          fos.write(bytes)
          fos.flush()
          fos.close()
          
          // 恢复原来的 StrictMode 策略
          StrictMode.setThreadPolicy(policy)
          
          const filePath = file.getAbsolutePath()
          const fileSize = file.length()
          
          // 关键日志：文件保存成功
          console.log(`公共目录文件保存成功: ${filePath}, 大小: ${fileSize} 字节`)
          
          // 刷新媒体库
          scanMediaFile(filePath)
          
          resolve(filePath)
        } catch (innerError) {
          StrictMode.setThreadPolicy(policy)
          throw innerError
        }
      } else {
        // iOS 使用私有目录
        resolve(null)
      }
    } catch (error) {
      console.error('公共目录保存失败:', error)
      // 降级：尝试保存到应用外部私有目录
      try {
        const main = plus.android.runtimeMainActivity()
        const File = plus.android.importClass('java.io.File')
        const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
        
        // 使用应用外部存储私有目录
        const externalFilesDir = main.getExternalFilesDir(null)
        const dirFile = new File(externalFilesDir, '台区数据')
        
        if (!dirFile.exists()) {
          dirFile.mkdirs()
        }
        
        const file = new File(dirFile, fileName)
        const fos = new FileOutputStream(file)
        const bytes = new Uint8Array(arrayBuffer)
        fos.write(bytes)
        fos.flush()
        fos.close()
        
        const filePath = file.getAbsolutePath()
        const fileSize = file.length()
        console.log(`降级保存成功: ${filePath}, 大小: ${fileSize} 字节`)
        resolve(filePath)
      } catch (fallbackError) {
        console.error('降级保存也失败:', fallbackError)
        resolve(null)
      }
    }
  })
}

/**
 * 调用 MediaScanner 刷新媒体库
 */
function scanMediaFile(filePath) {
  // #ifdef APP-PLUS
  try {
    const main = plus.android.runtimeMainActivity()
    const MediaScannerConnection = plus.android.importClass('android.media.MediaScannerConnection')
    const File = plus.android.importClass('java.io.File')
    
    const file = new File(filePath)
    if (!file.exists()) {
      console.log('文件不存在，跳过扫描')
      return
    }
    
    // 使用 MediaScannerConnection 扫描文件
    MediaScannerConnection.scanFile(main, [filePath], null, {
      onScanCompleted: function(path, uri) {
        console.log('MediaScanner 扫描完成:', path)
      }
    })
    
    console.log('MediaScanner 已触发')
  } catch (error) {
    console.error('MediaScanner 调用失败:', error)
  }
  // #endif
}

/**
 * 分享Excel文件（修复版）
 * @param {string} filePath - 公共目录文件路径
 */
export async function shareExcel(filePath) {
  return new Promise((resolve, reject) => {
    // #ifdef APP-PLUS
    // Android 平台使用 Intent 分享
    if (plus.os.name === 'Android') {
      try {
        console.log('shareExcel - 文件路径:', filePath)
        
        const main = plus.android.runtimeMainActivity()
        const Intent = plus.android.importClass('android.content.Intent')
        const File = plus.android.importClass('java.io.File')
        const Uri = plus.android.importClass('android.net.Uri')
        const StrictMode = plus.android.importClass('android.os.StrictMode')
        
        const file = new File(filePath)
        if (!file.exists()) {
          reject(new Error('文件不存在，请重新导出'))
          return
        }
        
        const fileSize = file.length()
        console.log('分享文件大小:', fileSize, '字节')
        
        if (fileSize === 0) {
          reject(new Error('文件内容为空，请重新导出'))
          return
        }
        
        // 允许在主线程进行文件操作
        const policy = StrictMode.getThreadPolicy()
        StrictMode.setThreadPolicy(StrictMode.ThreadPolicy.Builder().permitAll().build())
        
        try {
          const intent = new Intent(Intent.ACTION_SEND)
          // 设置正确的 MIME 类型
          intent.setType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
          
          // 使用 FileProvider 获取 content:// URI
          let uri
          try {
            const FileProvider = plus.android.importClass('androidx.core.content.FileProvider')
            const packageName = main.getPackageName()
            const authority = packageName + '.fileprovider'
            uri = FileProvider.getUriForFile(main, authority, file)
            console.log('使用 FileProvider URI')
          } catch (providerError) {
            // 降级：直接使用 file:// URI（Android 7.0 以下）
            uri = Uri.fromFile(file)
            console.log('使用 file:// URI')
          }
          
          // 设置分享内容
          intent.putExtra(Intent.EXTRA_STREAM, uri)
          intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          
          // 创建选择器
          const chooserIntent = Intent.createChooser(intent, '分享Excel文件')
          chooserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          
          // 启动分享
          main.startActivity(chooserIntent)
          
          // 恢复原来的 StrictMode 策略
          StrictMode.setThreadPolicy(policy)
          
          resolve()
        } catch (innerError) {
          StrictMode.setThreadPolicy(policy)
          throw innerError
        }
      } catch (error) {
        console.error('分享失败:', error)
        // 降级方案：使用 plus.runtime.openFile 打开文件
        try {
          plus.runtime.openFile(filePath, {}, (err) => {
            if (err) {
              reject(new Error('分享失败，请尝试手动打开文件'))
            } else {
              resolve()
            }
          })
        } catch (openError) {
          reject(new Error('分享失败: ' + (error.message || '未知错误')))
        }
      }
    } else {
      // iOS 使用 plus.share.sendWithSystem
      plus.share.sendWithSystem({
        type: 'file',
        title: '台区数据',
        content: '导出的Excel文件',
        href: filePath,
        pictures: [],
        thumbs: []
      }, () => {
        resolve()
      }, (error) => {
        reject(new Error('分享失败: ' + (error.message || '未知错误')))
      })
    }
    // #endif

    // #ifdef MP-WEIXIN
    wx.shareFileMessage({
      filePath: filePath,
      success: () => resolve(),
      fail: (error) => reject(new Error('分享失败: ' + error.errMsg))
    })
    // #endif

    // #ifndef APP-PLUS || MP-WEIXIN
    reject(new Error('当前环境不支持分享'))
    // #endif
  })
}

/**
 * 导出单个台区数据
 */
export async function exportSingleArea(areaData, options = {}) {
  const { onProgress } = options

  // 生成Excel
  const excelData = await generateExcel({
    areaList: [areaData],
    onProgress
  })

  // 生成文件名
  const fileName = generateFileName([areaData], areaData.builder, null)

  // 保存文件
  const filePath = await saveExcelToLocal(excelData, fileName)

  return filePath
}

/**
 * 导出多个台区数据
 */
export async function exportMultipleAreas(areaList, selectedIds = null, options = {}) {
  const { builder, onProgress } = options

  // 过滤选中的台区
  let areasToExport = areaList
  if (selectedIds && selectedIds.length > 0) {
    areasToExport = areaList.filter(area =>
      selectedIds.includes(area.id.toString()) || selectedIds.includes(area.id)
    )
  }

  if (areasToExport.length === 0) {
    throw new Error('没有可导出的台区数据')
  }

  // 生成Excel
  const excelData = await generateExcel({
    areaList: areasToExport,
    onProgress
  })

  // 生成文件名
  const fileName = generateFileName(areasToExport, builder || areasToExport[0].builder, null)

  // 保存文件
  const filePath = await saveExcelToLocal(excelData, fileName)

  return filePath
}

/**
 * 兼容旧版本的导出函数
 */
export async function exportExcel(areaData, options = {}) {
  const { showLoading = true } = options

  if (!areaData || !areaData.userList || !Array.isArray(areaData.userList)) {
    throw new Error('无效的台区数据格式')
  }

  // 生成文件名
  const fileName = generateFileName([areaData], areaData.builder, null)

  // 显示加载提示
  if (showLoading) {
    uni.showLoading({
      title: '正在导出 (0%)...',
      mask: true
    })
  }

  try {
    // 生成Excel
    const excelData = await generateExcel({
      areaList: [areaData],
      onProgress: (p) => {
        if (showLoading) {
          const percent = Math.round((p.current / p.total) * 100)
          uni.showLoading({
            title: `正在导出 (${percent}%)...`,
            mask: true
          })
        }
      }
    })

    // 保存文件
    const filePath = await saveExcelToLocal(excelData, fileName)

    if (showLoading) {
      uni.hideLoading()
    }

    // 显示成功提示，直接分享文件
    uni.showModal({
      title: '导出成功',
      content: `文件已保存至：下载/台区数据/${fileName}`,
      confirmText: '分享文件',
      cancelText: '关闭',
      success: async (res) => {
        if (res.confirm) {
          try {
            await shareExcel(filePath)
            uni.showToast({ title: '分享成功', icon: 'success' })
          } catch (err) {
            uni.showToast({ title: err.message || '分享失败', icon: 'none' })
          }
        }
      }
    })
  } catch (error) {
    if (showLoading) {
      uni.hideLoading()
    }
    uni.showModal({
      title: '导出失败',
      content: error.message || '请检查存储空间是否充足',
      showCancel: false
    })
  }
}

export default {
  generateExcel,
  generateFileName,
  saveExcelToLocal,
  shareExcel,
  exportSingleArea,
  exportMultipleAreas,
  exportExcel
}