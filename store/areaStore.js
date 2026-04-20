import { defineStore } from 'pinia'
import { getAreaData, saveAreaData } from '@/utils/storage'
import { createAreaExcel, addUserToExcel, updateUserInExcel } from '@/utils/excelManager'
import brandList from '@/static/brand.json'

export const useAreaStore = defineStore('area', {
  state: () => ({
    areaList: getAreaData()
  }),
  actions: {
    // 创建台区
    async addArea(areaInfo) {
      // 先创建Excel文件（必须成功）
      let excelPath = ''
      try {
        excelPath = await createAreaExcel(areaInfo.areaName, areaInfo.builder)
        console.log('创建台区 - Excel创建成功:', excelPath)
        
        // 验证路径非空
        if (!excelPath) {
          throw new Error('Excel路径为空')
        }
      } catch (error) {
        console.error('创建Excel文件失败:', error)
        // 抛出错误，让调用方处理
        throw new Error('Excel创建失败: ' + (error.message || error))
      }
      
      const newArea = {
        id: Date.now(), 
        areaName: areaInfo.areaName, 
        builder: areaInfo.builder, 
        userList: [],
        excelPath: excelPath // 保存Excel文件路径
      }
      this.areaList.unshift(newArea)
      saveAreaData(this.areaList)
      return newArea
    },

    // 添加用户
    async addUser(areaId, userName) {
      const area = this.areaList.find(i => i.id == areaId)
      const newUser = {
        id: Date.now(), 
        userName: userName, 
        collectPhotos: [], 
        installPhotos: [], 
        brand: '待识别', 
        model: '待识别', 
        processStatus: '未收资',
        flowStatus: 'NOT_COLLECT',
        previousFlowStatus: '',
        bluetoothDataSaved: false,
        inverterModel: {
          model: '拍照识别',
          power: '手动填写'
        }
      }
      area.userList.push(newUser)
      saveAreaData(this.areaList)
      
      // 更新Excel文件
      if (area.excelPath) {
        try {
          await addUserToExcel(area.excelPath, newUser)
        } catch (error) {
          console.error('更新Excel失败:', error)
        }
      }
    },

    // 更新用户流程状态
    async updateUserFlow(userId, status) {
      for (const area of this.areaList) {
        const user = area.userList.find(i => i.id == userId)
        if (user) {
          user.flowStatus = status
          const statusMap = {
            'NOT_COLLECT': '未收资',
            'COLLECTED': '已收资，未安装',
            'INSTALLED': '已安装',
            'CANNOT_INSTALL': '无法安装'
          }
          user.processStatus = statusMap[status]
          saveAreaData(this.areaList)
          
          // 更新Excel
          if (area.excelPath) {
            try {
              await updateUserInExcel(area.excelPath, userId, user)
            } catch (error) {
              console.error('更新Excel失败:', error)
            }
          }
          return
        }
      }
    },

    // 设置用户无法安装状态
    setUserCannotInstall(userId) {
      for (const area of this.areaList) {
        const user = area.userList.find(i => i.id == userId)
        if (user) {
          // 保存当前状态用于解锁恢复
          user.previousFlowStatus = user.flowStatus
          user.flowStatus = 'CANNOT_INSTALL'
          user.processStatus = '无法安装'
          saveAreaData(this.areaList)
          return
        }
      }
    },
    
    // 解锁用户无法安装状态（恢复之前的状态）
    unlockUserCannotInstall(userId) {
      for (const area of this.areaList) {
        const user = area.userList.find(i => i.id == userId)
        if (user) {
          // 恢复之前的状态，如果没有则恢复为未收资
          const previousStatus = user.previousFlowStatus || 'NOT_COLLECT'
          user.flowStatus = previousStatus
          user.previousFlowStatus = '' // 清除保存的状态
          
          // 同步更新processStatus
          const statusMap = {
            'NOT_COLLECT': '未收资',
            'COLLECTED': '已收资，未安装',
            'INSTALLED': '已安装',
            'CANNOT_INSTALL': '无法安装'
          }
          user.processStatus = statusMap[previousStatus] || '未收资'
          saveAreaData(this.areaList)
          return
        }
      }
    },
    
    // 设置蓝牙调试数据已保存
    setBluetoothDataSaved(userId, saved = true) {
      for (const area of this.areaList) {
        const user = area.userList.find(i => i.id == userId)
        if (user) {
          user.bluetoothDataSaved = saved
          saveAreaData(this.areaList)
          return
        }
      }
    },

    // 🔥 修复：删除台区（修复失效问题，删除多余刷新）
    deleteArea(areaId) {
      // 严格类型匹配，彻底删除
      this.areaList = this.areaList.filter(i => i.id !== Number(areaId))
      // 保存到本地存储
      saveAreaData(this.areaList)
    },

    // 更新用户
    async updateUser(areaId, userId, data) {
      const area = this.areaList.find(i => i.id == areaId)
      const user = area.userList.find(i => i.id == userId)
      Object.assign(user, data)
      saveAreaData(this.areaList)
      
      // 更新Excel文件
      if (area.excelPath) {
        try {
          await updateUserInExcel(area.excelPath, userId, user)
        } catch (error) {
          console.error('更新Excel失败:', error)
        }
      }
    },

    // 更新逆变器型号信息
    updateInverterModel(areaId, userId, modelData) {
      const area = this.areaList.find(i => i.id == areaId)
      const user = area.userList.find(i => i.id == userId)
      if (user && user.inverterModel) {
        user.inverterModel.model = modelData.model || user.inverterModel.model
        user.inverterModel.power = modelData.power || user.inverterModel.power
        saveAreaData(this.areaList)
      }
    },

    // 刷新数据
    refreshData() {
      this.areaList = getAreaData()
    },
    
    // 更新台区信息
    updateArea(areaId, data) {
      const area = this.areaList.find(i => i.id == areaId)
      if (area) {
        Object.assign(area, data)
        saveAreaData(this.areaList)
      }
    }
  }
})