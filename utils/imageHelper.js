/**
 * 图片持久化工具模块
 * 将临时照片复制到应用永久存储目录，确保APP重启后照片仍然存在
 */

/**
 * 保存图片到永久存储目录
 * @param {string} tempPath - 临时文件路径
 * @param {string} userId - 用户ID
 * @param {string} photoType - 照片类型 (front/nameplate/interface/install_connect/install_full)
 * @returns {Promise<string>} 永久存储路径
 */
export async function saveImageToPermanent(tempPath, userId, photoType) {
  return new Promise((resolve, reject) => {
    // #ifdef APP-PLUS
    try {
      // 生成唯一文件名
      const timestamp = Date.now()
      const fileName = `${userId}_${photoType}_${timestamp}.jpg`
      
      // 使用 plus.io 保存到应用永久目录 (_doc/images/)
      const permanentPath = `_doc/images/${fileName}`
      
      // 复制文件
      plus.io.resolveLocalFileSystemURL(tempPath, (entry) => {
        // 获取目标目录
        plus.io.resolveLocalFileSystemURL('_doc/', (docEntry) => {
          // 获取或创建 images 目录
          docEntry.getDirectory('images', { create: true, exclusive: false }, (dirEntry) => {
            // 复制文件到目标目录
            entry.copyTo(dirEntry, fileName, (copiedEntry) => {
              const savedPath = copiedEntry.fullPath
              console.log('图片保存成功:', savedPath)
              resolve(savedPath)
            }, (error) => {
              console.error('复制图片失败:', error)
              // 复制失败时返回原路径
              resolve(tempPath)
            })
          }, (error) => {
            console.error('创建images目录失败:', error)
            resolve(tempPath)
          })
        }, (error) => {
          console.error('获取_doc目录失败:', error)
          resolve(tempPath)
        })
      }, (error) => {
        console.error('解析临时路径失败:', error)
        resolve(tempPath)
      })
    } catch (error) {
      console.error('保存图片异常:', error)
      resolve(tempPath)
    }
    // #endif
    
    // #ifndef APP-PLUS
    // 非APP环境，直接返回原路径
    resolve(tempPath)
    // #endif
  })
}

/**
 * 批量保存图片
 * @param {Array<string>} tempPaths - 临时文件路径数组
 * @param {string} userId - 用户ID
 * @param {string} photoType - 照片类型
 * @returns {Promise<Array<string>>} 永久存储路径数组
 */
export async function saveImagesToPermanent(tempPaths, userId, photoType) {
  const results = []
  for (let i = 0; i < tempPaths.length; i++) {
    const path = await saveImageToPermanent(tempPaths[i], userId, `${photoType}_${i}`)
    results.push(path)
  }
  return results
}

/**
 * 检查图片路径是否有效
 * @param {string} imagePath - 图片路径
 * @returns {Promise<boolean>} 是否有效
 */
export async function checkImageExists(imagePath) {
  return new Promise((resolve) => {
    // #ifdef APP-PLUS
    plus.io.resolveLocalFileSystemURL(imagePath, () => {
      resolve(true)
    }, () => {
      resolve(false)
    })
    // #endif
    
    // #ifndef APP-PLUS
    resolve(true)
    // #endif
  })
}

/**
 * 删除永久存储的图片
 * @param {string} imagePath - 图片路径
 * @returns {Promise<boolean>} 是否删除成功
 */
export async function deletePermanentImage(imagePath) {
  return new Promise((resolve) => {
    // #ifdef APP-PLUS
    plus.io.resolveLocalFileSystemURL(imagePath, (entry) => {
      entry.remove(() => {
        console.log('图片删除成功:', imagePath)
        resolve(true)
      }, (error) => {
        console.error('图片删除失败:', error)
        resolve(false)
      })
    }, (error) => {
      console.error('解析图片路径失败:', error)
      resolve(false)
    })
    // #endif
    
    // #ifndef APP-PLUS
    resolve(true)
    // #endif
  })
}

export default {
  saveImageToPermanent,
  saveImagesToPermanent,
  checkImageExists,
  deletePermanentImage
}