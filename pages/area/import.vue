<template>
  <view class="container">
    <view class="title">导入台区资料</view>

    <!-- 使用 uni.chooseFile 调起系统文件管理器 -->
    <button class="main-btn" @click="chooseFile">选择本地Excel文件</button>

    <!-- 选中文件提示 -->
    <view class="tip" v-if="fileName">已选择：{{ fileName }}</view>

    <!-- 数据预览 -->
    <view class="preview" v-if="dataList.length">
      <view class="preview-title">解析成功：{{ dataList.length }} 条数据</view>
      <view v-for="(item, index) in dataList" :key="index">
        {{ index + 1 }}. 台区：{{ item.areaName }} | 施工人：{{ item.builder }}
      </view>
    </view>

    <!-- 导入按钮 -->
    <button class="submit-btn" v-if="dataList.length" @click="submitData">
      确认导入
    </button>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import ExcelJS from 'exceljs'
import { showSuccess, showError, showWarning, showInfo } from '@/utils/toast'

const fileName = ref('')
const dataList = ref([])

// 使用原生Android Intent调起系统文件管理器（根治相册问题）
const chooseFile = () => {
  // #ifdef APP-PLUS
  // 请求存储权限
  plus.android.requestPermissions(['android.permission.READ_EXTERNAL_STORAGE'], (result) => {
    if (result.deniedPresent.length > 0) {
      showWarning('需要存储权限才能选择文件')
      return
    }

    try {
      // 导入Android类
      const Intent = plus.android.importClass('android.content.Intent')
      const main = plus.android.runtimeMainActivity()
      const intent = new Intent(Intent.ACTION_GET_CONTENT)

      // 设置Excel文件类型 - 直接使用MIME类型限制
      intent.setType('*/*')
      intent.addCategory(Intent.CATEGORY_OPENABLE)

      // 添加额外的MIME类型限制
      const mimeTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
        'application/vnd.ms-excel' // .xls
      ]

      // 直接使用EXTRA_MIME_TYPES来限制文件类型
      intent.putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes)
      intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)

      // 设置回调
      main.onActivityResult = (requestCode, resultCode, data) => {
        if (requestCode === 2024 && resultCode === -1) { // -1 = RESULT_OK
          try {
            const uri = plus.android.importClass('android.net.Uri').parse(data)
            const filePath = getRealPathFromURI(uri)

            if (filePath && (filePath.endsWith('.xlsx') || filePath.endsWith('.xls'))) {
              // 获取文件名
              const pathArr = filePath.split('/')
              fileName.value = pathArr[pathArr.length - 1]

              // 读取文件内容
              plus.io.resolveLocalFileSystemURL(filePath, (entry) => {
                entry.file((fileObj) => {
                  const reader = new plus.io.FileReader()
                  reader.onloadend = async (e) => {
                    try {
                      const data = e.target.result
                      // 使用ExcelJS解析
                      const workbook = new ExcelJS.Workbook()
                      await workbook.xlsx.load(data)

                      const worksheet = workbook.getWorksheet(1)
                      const jsonData = []

                      worksheet.eachRow((row, rowNumber) => {
                        if (rowNumber === 1) return // 跳过表头

                        const item = {
                          areaName: row.getCell(1).value || '未知台区',
                          builder: row.getCell(2).value || '未知施工人',
                          userCount: row.getCell(3).value || 0
                        }
                        jsonData.push(item)
                      })

                      // 格式化数据
                      dataList.value = jsonData
                      showSuccess('解析成功')
                    } catch (err) {
                      showError('解析失败')
                      console.error('Excel解析失败:', err)
                    }
                  }
                  reader.readAsArrayBuffer(fileObj)
                })
              }, (error) => {
                showError('文件读取失败')
                console.error('文件读取失败:', error)
              })
            } else {
              showWarning('请选择Excel文件(.xls/.xlsx)')
            }
          } catch (err) {
            console.error('处理文件失败:', err)
            showError('文件处理失败')
          }
        }
        // 清理回调
        main.onActivityResult = null
      }

      // 启动文件选择器
      main.startActivityForResult(intent, 2024)

    } catch (err) {
      console.error('启动文件选择器失败:', err)
      showError('启动文件选择器失败')
    }
  }, (error) => {
    console.error('权限请求失败:', error)
    showError('权限请求失败')
  })
  // #endif

  // #ifndef APP-PLUS
  // 非App端使用H5的文件选择
  showInfo('请在App端使用此功能')
  // #endif
}

// 辅助函数：从URI获取真实文件路径
const getRealPathFromURI = (uri) => {
  try {
    const main = plus.android.runtimeMainActivity()
    const ContentResolver = plus.android.importClass('android.content.ContentResolver')
    const Cursor = plus.android.importClass('android.database.Cursor')
    const MediaStore = plus.android.importClass('android.provider.MediaStore')
    const DocumentsContract = plus.android.importClass('android.provider.DocumentsContract')

    let filePath = ''

    // 处理不同类型的URI
    if (plus.android.invoke(uri, 'getScheme') === 'content') {
      const cursor = plus.android.invoke(main.getContentResolver(), 'query', uri, null, null, null, null)
      if (cursor && plus.android.invoke(cursor, 'moveToFirst')) {
        const columnIndex = plus.android.invoke(cursor, 'getColumnIndex', MediaStore.MediaColumns.DATA)
        filePath = plus.android.invoke(cursor, 'getString', columnIndex)
        plus.android.invoke(cursor, 'close')
      }
    } else if (plus.android.invoke(uri, 'getScheme') === 'file') {
      filePath = plus.android.invoke(uri, 'getPath')
    }

    return filePath || plus.android.invoke(uri, 'toString')
  } catch (err) {
    console.error('获取文件路径失败:', err)
    return plus.android.invoke(uri, 'toString')
  }
}

// 提交导入
const submitData = () => {
  showSuccess('导入成功')
  setTimeout(() => uni.navigateBack(), 1500)
}
</script>

<style scoped>
.container {
  padding: 30rpx;
  background: #f5f5f5;
  min-height: 100vh;
}
.title {
  font-size: 36rpx;
  text-align: center;
  margin: 40rpx 0;
}

.main-btn {
  width: 100%;
  height: 90rpx;
  background: #1677ff;
  color: #fff;
  border: none;
  border-radius: 12rpx;
  font-size: 30rpx;
  margin: 20rpx 0;
}

.tip {
  font-size: 28rpx;
  color: #1677ff;
  margin: 20rpx 0;
}
.preview {
  background: #fff;
  padding: 20rpx;
  border-radius: 10rpx;
  margin: 30rpx 0;
  line-height: 2;
}
.preview-title {
  font-weight: bold;
  margin-bottom: 15rpx;
  font-size: 28rpx;
}
.submit-btn {
  background: #52c41a;
  color: #fff;
  height: 90rpx;
  border-radius: 12rpx;
  font-size: 30rpx;
  width: 100%;
}
</style>
