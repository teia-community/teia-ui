import axios from 'axios'
import {
  createProxySchema,
  PROXY_FACTORY_CONTRACT,
  SIGNING_CONTRACT,
} from '@constants'
import { createWithEqualityFn } from 'zustand/traditional'
import {
  createJSONStorage,
  persist,
  subscribeWithSelector,
} from 'zustand/middleware'

import { useModalStore } from './modalStore'
import { Tezos, useUserStore } from './userStore'
import { MichelsonMap } from '@taquito/michelson-encoder'
import { OpKind } from '@taquito/taquito'
import { packData, Packer } from '@utils/swap'
interface CollabState {
  originatedContract?: string
  originationOpHash?: string
  findOriginatedContractFromOpHash: (hash: string) => void
  sign: (objkt_ids: string[]) => Promise<string | undefined>
}

export const useCollabStore = createWithEqualityFn<CollabState>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        originatedContract: undefined,
        findOriginatedContractFromOpHash: async (hash) => {
          axios
            .get(`https://api.tzkt.io/v1/operations/originations/${hash}`)
            .then((response) => {
              const { data } = response

              console.log('response from originations call', data[0])

              if (data[0]) {
                console.log('There is correct data', data[0])

                // Send the originated contract to the UI via context
                const { originatedContract } = data[0]

                set({
                  originatedContract,
                  originationOpHash: undefined,
                }) // save hash

                console.log(
                  'Saved state originatedContract',
                  originatedContract
                )
              }
            })
        },

        sign: async (objkt_ids) => {
          const handleOp = useUserStore.getState().handleOp
          const step = useModalStore.getState().step
          const showError = useModalStore.getState().showError
          step('Signing OBJKT', 'Waiting for wallet', true)

          try {
            const contract = await Tezos.wallet.at(SIGNING_CONTRACT)
            const list = objkt_ids.map((objkt_id) => ({
              kind: OpKind.TRANSACTION as const,
              ...contract.methodsObject
                .sign(objkt_id)
                .toTransferParams({ amount: 0, storageLimit: 310 }),
            }))
            return await handleOp(Tezos.wallet.batch(list), 'Signing OBJKT')
          } catch (e) {
            showError('Signing OBJKT', e)
          }
        },
        originateProxy: async (participantData: any) => {
          const step = useModalStore.getState().step
          const handleOp = useUserStore.getState().handleOp

          console.log('originateProxy', participantData)

          // Clear any existing calls
          set({
            originationOpHash: undefined,
            originatedContract: undefined,
          })

          // Show progress during creation
          step('Originate', 'creating collaborative contract')

          let op
          try {
            const participantMap = MichelsonMap.fromLiteral(participantData)
            const packDataParams = packData(participantMap, createProxySchema)

            // Pack hex data for origination call
            const { packed } = await Packer.packData(packDataParams)

            // Blockchain ops
            const contract = await Tezos.wallet.at(PROXY_FACTORY_CONTRACT)
            op = contract.methodsObject.create_proxy({
              params: packed,
              templateName: 'hic_proxy',
            })
          } catch (e) {
            useModalStore.getState().showError('Originate', e)
            return
          }

          const opHash = await handleOp(op, 'Originate', { amount: 0 })
          set({
            originationOpHash: opHash,
          })
        },
      }),
      {
        name: 'collab',
        storage: createJSONStorage(() => localStorage), // or sessionStorage?
        // only a creation in progress has to survive a reload
        merge: (persisted, current) => ({
          ...current,
          originationOpHash: (persisted as CollabState | undefined)
            ?.originationOpHash,
        }),
      }
    )
  )
)
