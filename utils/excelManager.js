/**
 * Excel文件管理器（使用ExcelJS库）
 * 负责创建、更新、导出Excel文件，支持图片嵌入
 * 
 * 核心修复：
 * 1. 统一使用 plus.io.PRIVATE_DOC 作为私有目录
 * 2. 新增 exposeToPublic() 将文件复制到公共 Download 目录
 * 3. 调用 MediaScanner 刷新媒体库，让文件管理器可见
 * 4. 修复 shareExcel() 使用真实 file:// URI 分享
 */
import ExcelJS from 'exceljs'

/**
 * 表头定义
 */
const HEADERS = [
  '用户编号', '用户名称', '正面照', '铭牌照', '接口照',
  '逆变器型号', '品牌名称', '判定结果', '逆变器数据', '安装连接照', '安装全貌照'
]

/**
 * 列宽定义
 */
const COLUMN_WIDTHS = [15, 12, 20, 20, 20, 18, 15, 12, 20, 20, 20]

/**
 * 图片尺寸配置
 */
const IMAGE_CONFIG = {
  width: 100,  // 图片宽度（像素）
  height: 75   // 图片高度（像素）
}

/**
 * 检查并申请存储权限
 */
export async function requestStoragePermission() {
  // #ifdef APP-PLUS
  return new Promise((resolve) => {
    if (plus.os.name === 'Android') {
      const Build = plus.android.importClass('android.os.Build')
      const sdkVersion = Build.VERSION.SDK_INT
      console.log('Android SDK版本:', sdkVersion)

      if (sdkVersion >= 23) {
        const main = plus.android.runtimeMainActivity()
        const PackageManager = plus.android.importClass('android.content.pm.PackageManager')

        const checkSelfPermission = (permission) => {
          try {
            const result = main.checkSelfPermission(permission)
            return result === PackageManager.PERMISSION_GRANTED
          } catch (e) {
            return false
          }
        }

        const hasWrite = checkSelfPermission('android.permission.WRITE_EXTERNAL_STORAGE')
        const hasRead = checkSelfPermission('android.permission.READ_EXTERNAL_STORAGE')

        console.log('当前权限状态 - 写入:', hasWrite, '读取:', hasRead)

        if (hasWrite && hasRead) {
          resolve(true)
        } else {
          const permissions = [
            'android.permission.WRITE_EXTERNAL_STORAGE',
            'android.permission.READ_EXTERNAL_STORAGE'
          ]

          plus.android.requestPermissions(permissions, (result) => {
            console.log('权限申请结果:', JSON.stringify(result))
            let granted = false
            if (result.granted && result.granted.length > 0) {
              granted = true
            } else if (result['android.permission.WRITE_EXTERNAL_STORAGE'] === 0) {
              granted = true
            }
            resolve(granted)
          }, (error) => {
            console.error('权限申请失败:', error)
            resolve(false)
          })
        }
      } else {
        resolve(true)
      }
    } else {
      resolve(true)
    }
  })
  // #endif
  // #ifndef APP-PLUS
  return Promise.resolve(true)
  // #endif
}

/**
 * 创建台区Excel文件
 * @param {string} areaName - 台区名称
 * @param {string} builder - 施工人员
 * @returns {Promise<string>} 文件路径
 */
export async function createAreaExcel(areaName, builder) {
  // #ifdef APP-PLUS
  try {
    // 创建新的工作簿
    const workbook = new ExcelJS.Workbook()
    workbook.creator = '台区数据管理APP'
    workbook.lastModifiedBy = '台区数据管理APP'
    workbook.created = new Date()
    workbook.modified = new Date()

    // 创建工作表
    const sheetName = (areaName || '台区').replace(/[\\/:*?"<>|]/g, '_').substring(0, 31)
    const worksheet = workbook.addWorksheet(sheetName)

    // 设置列宽
    worksheet.columns = HEADERS.map((header, index) => ({
      header: header,
      key: header,
      width: COLUMN_WIDTHS[index]
    }))

    // 设置表头样式
    const headerRow = worksheet.getRow(1)
    headerRow.font = { bold: true }
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' }

    // 生成文件名
    const fileName = `${areaName}（${builder}）.xlsx`

    // 保存到私有目录
    const filePath = await saveWorkbookToPrivate(workbook, fileName)
    console.log('Excel文件创建成功:', filePath)
    return filePath

  } catch (error) {
    console.error('创建Excel失败:', error)
    throw error
  }
  // #endif
  // #ifndef APP-PLUS
  return Promise.resolve('')
  // #endif
}

/**
 * 保存工作簿到私有目录（_doc/台区数据/）
 * 优化版：使用 Blob 写入 + 原生 Java API 备选 + 重试机制
 * @param {ExcelJS.Workbook} workbook - 工作簿对象
 * @param {string} fileName - 文件名
 * @returns {Promise<string>} 文件路径
 */
async function saveWorkbookToPrivate(workbook, fileName) {
  // 先生成 buffer（在 Promise 外部完成，避免异步问题）
  console.log('saveWorkbookToPrivate - 开始生成buffer')
  const buffer = await workbook.xlsx.writeBuffer()
  const uint8Array = new Uint8Array(buffer)
  console.log('saveWorkbookToPrivate - buffer大小:', uint8Array.length, '字节')
  
  // 策略1：尝试使用原生 Java API 直接写入（最可靠）
  try {
    const nativePath = await writeWithNativeJava(uint8Array, fileName)
    if (nativePath) {
      console.log('saveWorkbookToPrivate - 原生Java写入成功:', nativePath)
      return nativePath
    }
  } catch (err) {
    console.warn('saveWorkbookToPrivate - 原生Java写入失败，尝试plus.io:', err)
  }
  
  // 策略2：使用 plus.io Blob 方式写入
  return writeWithPlusIO(uint8Array, fileName)
}

/**
 * 使用原生 Java API 写入文件（最可靠的方式）
 */
async function writeWithNativeJava(uint8Array, fileName) {
  // #ifdef APP-PLUS
  return new Promise((resolve, reject) => {
    try {
      const main = plus.android.runtimeMainActivity()
      const File = plus.android.importClass('java.io.File')
      const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
      const Environment = plus.android.importClass('android.os.Environment')
      
      // 获取私有目录路径：/Android/data/包名/files/doc/
      const filesDir = main.getExternalFilesDir('doc')
      if (!filesDir) {
        throw new Error('无法获取私有目录')
      }
      
      const baseDir = new File(filesDir, '台区数据')
      if (!baseDir.exists()) {
        const created = baseDir.mkdirs()
        console.log('writeWithNativeJava - 创建目录:', created)
      }
      
      const targetFile = new File(baseDir, fileName)
      const targetPath = targetFile.getAbsolutePath()
      
      console.log('writeWithNativeJava - 目标路径:', targetPath)
      
      // 写入文件
      const fos = new FileOutputStream(targetFile)
      fos.write(uint8Array)
      fos.flush()
      fos.close()
      
      // 验证文件
      const savedSize = targetFile.length()
      console.log('writeWithNativeJava - 写入成功，大小:', savedSize, '字节')
      
      if (savedSize !== uint8Array.length) {
        console.warn('writeWithNativeJava - 文件大小不匹配，预期:', uint8Array.length, '实际:', savedSize)
      }
      
      // 返回 plus.io 兼容的路径格式
      resolve(targetPath)
    } catch (error) {
      console.error('writeWithNativeJava - 失败:', error)
      reject(error)
    }
  })
  // #endif
  // #ifndef APP-PLUS
  return Promise.resolve(null)
  // #endif
}

/**
 * 使用 plus.io Blob 方式写入（备选方案）
 */
async function writeWithPlusIO(uint8Array, fileName) {
  return new Promise((resolve, reject) => {
    // 超时保护：15秒后自动reject（增加超时时间）
    const timeoutId = setTimeout(() => {
      console.error('writeWithPlusIO - 超时！plus.io 操作未在15秒内完成')
      reject(new Error('保存超时，请检查存储权限或磁盘空间'))
    }, 15000)
    
    const clearTimer = () => clearTimeout(timeoutId)
    
    try {
      console.log('writeWithPlusIO - 请求文件系统 PRIVATE_DOC')
      
      // 创建 Blob 对象（比直接写 ArrayBuffer 更可靠）
      const blob = new Blob([uint8Array], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      console.log('writeWithPlusIO - Blob大小:', blob.size, '字节')

      // 保存到私有目录
      plus.io.requestFileSystem(plus.io.PRIVATE_DOC, (fs) => {
        console.log('writeWithPlusIO - 获取文件系统成功')
        
        fs.root.getDirectory('台区数据', { create: true }, (dirEntry) => {
          console.log('writeWithPlusIO - 获取目录成功:', dirEntry.fullPath)
          
          dirEntry.getFile(fileName, { create: true }, (fileEntry) => {
            console.log('writeWithPlusIO - 获取文件成功:', fileEntry.fullPath)
            
            fileEntry.createWriter((writer) => {
              console.log('writeWithPlusIO - 创建写入器成功，开始写入')
              
              // 设置写入位置为0（覆盖写入）
              writer.seek(0)
              
              writer.onwrite = () => {
                console.log('writeWithPlusIO - 写入完成，验证文件')
                
                fileEntry.getMetadata((meta) => {
                  clearTimer()
                  if (meta.size === 0) {
                    console.error('writeWithPlusIO - 文件大小为0，写入失败')
                    reject(new Error('文件写入失败：文件大小为0'))
                  } else {
                    console.log('writeWithPlusIO - 验证成功，文件大小:', meta.size, '字节')
                    resolve(fileEntry.fullPath)
                  }
                }, (err) => {
                  clearTimer()
                  console.warn('writeWithPlusIO - getMetadata失败，但文件已保存:', err)
                  resolve(fileEntry.fullPath)
                })
              }
              
              writer.onerror = (err) => {
                clearTimer()
                console.error('writeWithPlusIO - 文件写入失败:', err)
                reject(new Error('文件写入失败: ' + (err.message || JSON.stringify(err))))
              }
              
              writer.onabort = () => {
                clearTimer()
                console.error('writeWithPlusIO - 写入被中止')
                reject(new Error('写入被中止'))
              }
              
              // 使用 Blob 写入
              writer.write(blob)
            }, (err) => {
              clearTimer()
              console.error('writeWithPlusIO - 创建写入器失败:', err)
              reject(new Error('创建写入器失败'))
            })
          }, (err) => {
            clearTimer()
            console.error('writeWithPlusIO - 获取文件失败:', err)
            reject(new Error('获取文件失败'))
          })
        }, (err) => {
          clearTimer()
          console.error('writeWithPlusIO - 获取目录失败:', err)
          reject(new Error('获取目录失败'))
        })
      }, (err) => {
        clearTimer()
        console.error('writeWithPlusIO - 获取文件系统失败:', err)
        reject(new Error('获取文件系统失败'))
      })
    } catch (error) {
      clearTimer()
      console.error('writeWithPlusIO - 异常:', error)
      reject(error)
    }
  })
}

/**
 * 读取Excel文件
 * @param {string} filePath - 文件路径（可以是 fullPath 或绝对路径）
 * @returns {Promise<ExcelJS.Workbook>} 工作簿对象
 */
export async function readExcelFile(filePath) {
  // #ifdef APP-PLUS
  try {
    console.log('readExcelFile - 路径:', filePath)
    
    // 提取文件名
    const fileName = filePath.split('/').pop()
    
    return new Promise((resolve, reject) => {
      plus.io.requestFileSystem(plus.io.PRIVATE_DOC, (fs) => {
        fs.root.getDirectory('台区数据', { create: false }, (dirEntry) => {
          dirEntry.getFile(fileName, { create: false }, (fileEntry) => {
            fileEntry.file((fileObj) => {
              console.log('readExcelFile - 文件对象大小:', fileObj.size)
              
              // 检查文件是否为空
              if (!fileObj.size || fileObj.size === 0) {
                console.log('readExcelFile - 文件为空，返回新工作簿')
                const workbook = createEmptyWorkbook()
                resolve(workbook)
                return
              }
              
              const reader = new plus.io.FileReader()
              reader.onloadend = async (e) => {
                try {
                  const data = e.target.result
                  const workbook = new ExcelJS.Workbook()
                  await workbook.xlsx.load(data)
                  console.log('readExcelFile - 解析成功，工作表数:', workbook.worksheets.length)
                  resolve(workbook)
                } catch (err) {
                  console.error('解析Excel失败:', err)
                  // 返回新工作簿而不是报错
                  resolve(createEmptyWorkbook())
                }
              }
              reader.onerror = (err) => {
                console.error('读取文件失败:', err)
                resolve(createEmptyWorkbook())
              }
              reader.readAsArrayBuffer(fileObj)
            }, (err) => {
              console.error('获取文件对象失败:', err)
              resolve(createEmptyWorkbook())
            })
          }, (err) => {
            console.error('获取文件失败:', err)
            resolve(createEmptyWorkbook())
          })
        }, (err) => {
          console.error('获取目录失败:', err)
          resolve(createEmptyWorkbook())
        })
      }, (err) => {
        console.error('请求文件系统失败:', err)
        reject(new Error('文件系统错误'))
      })
    })
  } catch (error) {
    console.error('读取Excel失败:', error)
    throw error
  }
  // #endif
  // #ifndef APP-PLUS
  return Promise.resolve(null)
  // #endif
}

/**
 * 创建空工作簿
 */
function createEmptyWorkbook() {
  const workbook = new ExcelJS.Workbook()
  const worksheet = workbook.addWorksheet('Sheet1')
  worksheet.columns = HEADERS.map((header, index) => ({
    header: header,
    key: header,
    width: COLUMN_WIDTHS[index]
  }))
  const headerRow = worksheet.getRow(1)
  headerRow.font = { bold: true }
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' }
  return workbook
}

/**
 * 保存工作簿到文件
 * @param {ExcelJS.Workbook} workbook - 工作簿对象
 * @param {string} filePath - 文件路径
 * @returns {Promise<void>}
 */
export async function saveWorkbookToFile(workbook, filePath) {
  // #ifdef APP-PLUS
  try {
    console.log('saveWorkbookToFile - 开始保存，路径:', filePath)
    
    // 生成buffer
    const bufferResult = await workbook.xlsx.writeBuffer()
    const uint8Array = new Uint8Array(bufferResult)
    console.log('saveWorkbookToFile - buffer大小:', uint8Array.length, '字节')

    // 提取文件名
    const fileName = filePath.split('/').pop()

    return new Promise((resolve, reject) => {
      plus.io.requestFileSystem(plus.io.PRIVATE_DOC, (fs) => {
        fs.root.getDirectory('台区数据', { create: true }, (dirEntry) => {
          // 先删除旧文件
          dirEntry.getFile(fileName, { create: false }, (oldFile) => {
            oldFile.remove(() => {
              console.log('saveWorkbookToFile - 已删除旧文件')
              doWrite()
            }, () => {
              doWrite()
            })
          }, () => {
            doWrite()
          })
          
          function doWrite() {
            dirEntry.getFile(fileName, { create: true }, (fileEntry) => {
              fileEntry.createWriter((writer) => {
                writer.onwrite = () => {
                  fileEntry.getMetadata((meta) => {
                    console.log('Excel保存成功，文件大小:', meta.size, '字节')
                    resolve()
                  }, () => {
                    console.log('Excel保存成功')
                    resolve()
                  })
                }
                writer.onerror = (err) => {
                  console.error('文件写入失败:', err)
                  reject(new Error('文件写入失败'))
                }
                writer.write(uint8Array.buffer)
              }, (err) => {
                console.error('创建写入器失败:', err)
                reject(new Error('创建写入器失败'))
              })
            }, (err) => {
              console.error('获取文件失败:', err)
              reject(new Error('获取文件失败'))
            })
          }
        }, (err) => {
          console.error('获取目录失败:', err)
          reject(new Error('获取目录失败'))
        })
      }, (err) => {
        console.error('获取文件系统失败:', err)
        reject(new Error('获取文件系统失败'))
      })
    })
  } catch (error) {
    console.error('保存Excel失败:', error)
    throw error
  }
  // #endif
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
              console.error('解析图片失败:', err)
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

    const imageId = workbook.addImage({
      base64: base64,
      extension: extension
    })

    worksheet.addImage(imageId, {
      tl: { col: col - 1, row: row - 1 },
      ext: { width: IMAGE_CONFIG.width, height: IMAGE_CONFIG.height }
    })

    const worksheetRow = worksheet.getRow(row)
    worksheetRow.height = IMAGE_CONFIG.height * 0.75

    console.log(`图片添加成功: 行${row}, 列${col}`)
  } catch (error) {
    console.error('添加图片失败:', error)
  }
}

/**
 * 添加用户行到Excel（支持图片嵌入）
 */
export async function addUserToExcel(filePath, user) {
  // #ifdef APP-PLUS
  try {
    console.log('addUserToExcel - 开始添加用户')
    
    let workbook = await readExcelFile(filePath)
    
    const worksheet = workbook.getWorksheet(1)
    if (!worksheet) {
      throw new Error('工作表为null')
    }

    // 获取当前最大行号
    let maxRow = 1
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > maxRow) maxRow = rowNumber
    })
    
    const newRow = maxRow + 1

    // 设置文本数据
    const row = worksheet.getRow(newRow)
    row.getCell(1).value = String(user.id)
    row.getCell(2).value = user.userName || ''
    row.getCell(6).value = user.inverterModel?.model || user.model || '待识别'
    row.getCell(7).value = user.brand || '待识别'
    row.getCell(8).value = getJudgeResult(user)
    row.getCell(9).value = user.bluetoothData || user.inverterModel?.power || '未填写'
    
    row.commit()

    // 添加图片
    if (user.collectPhotos && user.collectPhotos.length > 0) {
      if (user.collectPhotos[0]) await addImageToWorksheet(workbook, worksheet, user.collectPhotos[0], newRow, 3)
      if (user.collectPhotos[1]) await addImageToWorksheet(workbook, worksheet, user.collectPhotos[1], newRow, 4)
      if (user.collectPhotos[2]) await addImageToWorksheet(workbook, worksheet, user.collectPhotos[2], newRow, 5)
    }

    if (user.installPhotos && user.installPhotos.length > 0) {
      if (user.installPhotos[0]) await addImageToWorksheet(workbook, worksheet, user.installPhotos[0], newRow, 10)
      if (user.installPhotos[1]) await addImageToWorksheet(workbook, worksheet, user.installPhotos[1], newRow, 11)
    }

    await saveWorkbookToFile(workbook, filePath)
    console.log('用户数据添加成功')
  } catch (error) {
    console.error('添加用户数据失败:', error)
    throw error
  }
  // #endif
}

/**
 * 更新Excel中的用户数据
 */
export async function updateUserInExcel(filePath, userId, userData) {
  // #ifdef APP-PLUS
  try {
    console.log('updateUserInExcel - 开始更新，用户ID:', userId)
    
    const workbook = await readExcelFile(filePath)
    const worksheet = workbook.getWorksheet(1)

    if (!worksheet) {
      await addUserToExcel(filePath, userData)
      return
    }

    // 查找用户行
    const userIdStr = String(userId)
    const userIdDataStr = String(userData.id)
    const userNameStr = userData.userName
    
    let userRow = -1
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return

      const cellA = row.getCell(1).value
      const cellB = row.getCell(2).value

      if (String(cellA) === userIdStr || String(cellA) === userIdDataStr) {
        userRow = rowNumber
        return false
      }
      if (cellB === userNameStr) {
        userRow = rowNumber
        return false
      }
    })

    if (userRow === -1) {
      await addUserToExcel(filePath, userData)
      return
    }
    
    console.log('更新用户行:', userRow)

    // 更新文本数据
    const row = worksheet.getRow(userRow)
    row.getCell(1).value = String(userData.id)
    row.getCell(2).value = userData.userName || ''
    row.getCell(6).value = userData.inverterModel?.model || userData.model || '未完成'
    row.getCell(7).value = userData.brand || '待识别'
    row.getCell(8).value = getJudgeResult(userData)
    row.getCell(9).value = userData.bluetoothData || userData.inverterModel?.power || '未完成'
    
    row.commit()

    // 更新图片
    if (userData.collectPhotos && userData.collectPhotos.length > 0) {
      if (userData.collectPhotos[0]) await addImageToWorksheet(workbook, worksheet, userData.collectPhotos[0], userRow, 3)
      if (userData.collectPhotos[1]) await addImageToWorksheet(workbook, worksheet, userData.collectPhotos[1], userRow, 4)
      if (userData.collectPhotos[2]) await addImageToWorksheet(workbook, worksheet, userData.collectPhotos[2], userRow, 5)
    }

    if (userData.installPhotos && userData.installPhotos.length > 0) {
      if (userData.installPhotos[0]) await addImageToWorksheet(workbook, worksheet, userData.installPhotos[0], userRow, 10)
      if (userData.installPhotos[1]) await addImageToWorksheet(workbook, worksheet, userData.installPhotos[1], userRow, 11)
    }

    await saveWorkbookToFile(workbook, filePath)
    console.log('用户数据更新成功')
  } catch (error) {
    console.error('更新用户数据失败:', error)
    throw error
  }
  // #endif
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
 * 将私有目录文件暴露到公共 Download 目录
 * @param {string} fileName - 文件名
 * @returns {Promise<string>} 公共目录文件路径
 */
export async function exposeToPublic(fileName) {
  // #ifdef APP-PLUS
  return new Promise((resolve, reject) => {
    try {
      const main = plus.android.runtimeMainActivity()
      const File = plus.android.importClass('java.io.File')
      const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
      const FileInputStream = plus.android.importClass('java.io.FileInputStream')
      const Environment = plus.android.importClass('android.os.Environment')
      
      // 获取公共 Download 目录
      const downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
      const targetDir = new File(downloadsDir, '台区数据')
      if (!targetDir.exists()) {
        targetDir.mkdirs()
      }
      
      const targetFile = new File(targetDir, fileName)
      const targetPath = targetFile.getAbsolutePath()
      
      console.log('目标公共路径:', targetPath)
      
      // 从私有目录读取文件
      plus.io.requestFileSystem(plus.io.PRIVATE_DOC, (fs) => {
        fs.root.getDirectory('台区数据', { create: false }, (dirEntry) => {
          dirEntry.getFile(fileName, { create: false }, (fileEntry) => {
            fileEntry.file((fileObj) => {
              const reader = new plus.io.FileReader()
              reader.onloadend = (e) => {
                try {
                  const arrayBuffer = e.target.result
                  const uint8Array = new Uint8Array(arrayBuffer)
                  
                  console.log('读取到文件大小:', uint8Array.length, '字节')
                  
                  // 写入到公共目录
                  const fos = new FileOutputStream(targetFile)
                  fos.write(uint8Array)
                  fos.flush()
                  fos.close()
                  
                  const savedSize = targetFile.length()
                  console.log('文件复制成功:', targetPath, '大小:', savedSize, '字节')
                  
                  // 刷新媒体库
                  scanMediaFile(targetPath)
                  
                  resolve(targetPath)
                } catch (err) {
                  console.error('写入公共目录失败:', err)
                  reject(err)
                }
              }
              reader.onerror = (err) => {
                console.error('读取私有文件失败:', err)
                reject(err)
              }
              reader.readAsArrayBuffer(fileObj)
            }, (err) => {
              console.error('获取文件对象失败:', err)
              reject(err)
            })
          }, (err) => {
            console.error('获取私有文件失败:', err)
            reject(err)
          })
        }, (err) => {
          console.error('获取私有目录失败:', err)
          reject(err)
        })
      }, (err) => {
        console.error('获取文件系统失败:', err)
        reject(err)
      })
    } catch (error) {
      console.error('暴露到公共目录失败:', error)
      reject(error)
    }
  })
  // #endif
  // #ifndef APP-PLUS
  return Promise.resolve('')
  // #endif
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
 * @param {string} filePath - 私有目录文件路径或公共目录路径
 * @returns {Promise<string>} 公共目录文件路径
 */
export async function shareExcel(filePath) {
  // #ifdef APP-PLUS
  try {
    console.log('shareExcel - 输入路径:', filePath)
    
    // 提取文件名
    const fileName = filePath.split('/').pop()
    
    // 判断是否已经是公共目录路径
    let publicPath
    if (filePath.includes('/Download/')) {
      // 已经是公共目录路径
      publicPath = filePath
    } else {
      // 从私有目录暴露到公共目录
      publicPath = await exposeToPublic(fileName)
    }
    
    console.log('分享文件路径:', publicPath)
    
    // 验证文件存在且非空
    const File = plus.android.importClass('java.io.File')
    const file = new File(publicPath)
    if (!file.exists()) {
      throw new Error('文件不存在，请重新导出')
    }
    
    const fileSize = file.length()
    console.log('分享文件大小:', fileSize, '字节')
    
    if (fileSize === 0) {
      throw new Error('文件内容为空，请重新导出')
    }
    
    // 使用 Intent 分享
    const main = plus.android.runtimeMainActivity()
    const Intent = plus.android.importClass('android.content.Intent')
    const Uri = plus.android.importClass('android.net.Uri')
    const StrictMode = plus.android.importClass('android.os.StrictMode')
    
    // 允许在主线程进行文件操作（Android 9+ 需要）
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
      
      console.log('分享成功')
      return publicPath
    } catch (innerError) {
      StrictMode.setThreadPolicy(policy)
      throw innerError
    }
  } catch (error) {
    console.error('分享Excel失败:', error)
    throw error
  }
  // #endif
  // #ifndef APP-PLUS
  return Promise.reject(new Error('当前环境不支持分享'))
  // #endif
}

/**
 * 打开Excel文件
 */
export function openExcelFile(filePath) {
  // #ifdef APP-PLUS
  plus.runtime.openFile(filePath, {}, (error) => {
    console.error('打开文件失败:', error)
  })
  // #endif
}

export default {
  requestStoragePermission,
  createAreaExcel,
  readExcelFile,
  saveWorkbookToFile,
  addUserToExcel,
  updateUserInExcel,
  shareExcel,
  openExcelFile,
  exposeToPublic
}