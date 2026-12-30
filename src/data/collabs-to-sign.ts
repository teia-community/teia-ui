import useSWR from 'swr'
import { CollaboratorType, HEN_CONTRACT_FA2 } from '@constants'
import { fetchGraphQL } from './api'

interface Participant {
  shareholder_address: string
  shareholder_profile?: { name?: string }
}

interface Token {
  token_id: string
  name?: string
  minted_at: string
  mime_type?: string
  artifact_uri?: string
  display_uri?: string
  thumbnail_uri?: string
  teia_meta?: { accessibility?: object; content_rating?: string }
  signatures: { shareholder_address: string }[]
}

export interface WorkToSign extends Token {
  collab_address: string
  collab_name?: string
  /** The other core participants who have not signed either. */
  others: Participant[]
}

const query = `query CollabsToSign($address: String!) {
  teia_shareholders(
    where: {
      shareholder_address: { _eq: $address }
      holder_type: { _eq: "${CollaboratorType.CORE_PARTICIPANT}" }
    }
  ) {
    split_contract {
      contract_address
      contract_profile {
        name
      }
      shareholders(
        where: { holder_type: { _eq: "${CollaboratorType.CORE_PARTICIPANT}" } }
      ) {
        shareholder_address
        shareholder_profile {
          name
        }
      }
      created_tokens(
        where: {
          fa2_address: { _eq: "${HEN_CONTRACT_FA2}" }
          editions: { _gt: "0" }
          _not: { signatures: { shareholder_address: { _eq: $address } } }
        }
      ) {
        token_id
        name
        minted_at
        mime_type
        artifact_uri
        display_uri
        thumbnail_uri
        teia_meta {
          accessibility
          content_rating
        }
        signatures {
          shareholder_address
        }
      }
    }
  }
}`

/** Collab OBJKTs that wait for the signature of this wallet, newest first. */
export function useCollabsToSign(address?: string) {
  const { data, error, isLoading, mutate } = useSWR(
    address ? ['collabs-to-sign', address] : null,
    async () => {
      const { data, errors } = await fetchGraphQL(query, 'CollabsToSign', {
        address,
      })
      if (!data) throw new Error(errors?.[0]?.message || 'no data')

      return data.teia_shareholders
        .flatMap(
          ({
            split_contract: collab,
          }: {
            split_contract: {
              contract_address: string
              contract_profile?: { name?: string }
              shareholders: Participant[]
              created_tokens: Token[]
            }
          }) =>
            collab.created_tokens.map((token): WorkToSign => ({
              ...token,
              collab_address: collab.contract_address,
              collab_name: collab.contract_profile?.name,
              others: collab.shareholders.filter(
                ({ shareholder_address }) =>
                  shareholder_address !== address &&
                  !token.signatures.some(
                    (s) => s.shareholder_address === shareholder_address
                  )
              ),
            }))
        )
        .sort((a: WorkToSign, b: WorkToSign) =>
          b.minted_at.localeCompare(a.minted_at)
        ) as WorkToSign[]
    },
    { revalidateOnFocus: false }
  )

  return {
    works: data || [],
    error,
    isLoading,
    /** Drop signed works without waiting for the indexer to catch up. */
    removeWorks: (token_ids: string[]) =>
      mutate(
        data?.filter((w) => !token_ids.includes(w.token_id)),
        { revalidate: false }
      ),
  }
}
